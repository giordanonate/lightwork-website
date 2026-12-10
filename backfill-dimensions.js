// Reads local Portfolio-Content files, gets real image/video dimensions,
// and uploads/updates dimensions.json in R2.
// Run once to backfill existing files, then after adding new content.

require('dotenv').config();
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const ffprobeStatic = require('ffprobe-static');

ffmpeg.setFfprobePath(ffprobeStatic.path);

const config = {
  accountId: process.env.CF_ACCOUNT_ID,
  accessKeyId: process.env.CF_ACCESS_KEY_ID,
  secretAccessKey: process.env.CF_SECRET_ACCESS_KEY,
  bucketName: process.env.CF_BUCKET_NAME,
};

const CONTENT_FOLDER = path.join(__dirname, 'Portfolio-Content');
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
const VIDEO_EXTENSIONS = ['.mp4', '.mov'];

const s3Client = new S3Client({
  region: 'auto',
  endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  },
});

async function getImageDimensions(filePath) {
  const meta = await sharp(filePath).metadata();
  return { width: meta.width, height: meta.height };
}

function getVideoDimensions(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      const stream = metadata.streams.find(s => s.codec_type === 'video');
      if (!stream || !stream.width || !stream.height) {
        return reject(new Error('No video stream with dimensions found'));
      }
      resolve({ width: stream.width, height: stream.height });
    });
  });
}

function getAllFiles(dirPath, arrayOfFiles = [], basePath = dirPath) {
  fs.readdirSync(dirPath).forEach(file => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles, basePath);
    } else {
      const relativePath = path.relative(basePath, fullPath).replace(/\\/g, '/');
      arrayOfFiles.push({ fullPath, relativePath });
    }
  });
  return arrayOfFiles;
}

async function fetchExistingManifest() {
  try {
    const response = await s3Client.send(new GetObjectCommand({
      Bucket: config.bucketName,
      Key: 'dimensions.json',
    }));
    const chunks = [];
    for await (const chunk of response.Body) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return {};
  }
}

async function uploadManifest(manifest) {
  await s3Client.send(new PutObjectCommand({
    Bucket: config.bucketName,
    Key: 'dimensions.json',
    Body: JSON.stringify(manifest),
    ContentType: 'application/json',
  }));
  console.log('\nUploaded dimensions.json to R2 ✓');
}

async function main() {
  const forceAll = process.argv.includes('--force');

  if (!fs.existsSync(CONTENT_FOLDER)) {
    console.error('ERROR: Portfolio-Content folder not found at', CONTENT_FOLDER);
    return;
  }

  console.log('Fetching existing dimensions manifest from R2...');
  const manifest = await fetchExistingManifest();
  const existingCount = Object.keys(manifest).length;
  console.log(`Existing entries: ${existingCount}\n`);

  const allFiles = getAllFiles(CONTENT_FOLDER);
  const mediaFiles = allFiles.filter(f => {
    const ext = path.extname(f.fullPath).toLowerCase();
    return [...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS].includes(ext);
  });

  console.log(`Found ${mediaFiles.length} local media files\n`);

  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (const file of mediaFiles) {
    // R2 key format: Portfolio-Content/Category/filename.ext
    const r2Key = `Portfolio-Content/${file.relativePath}`;

    if (!forceAll && manifest[r2Key]) {
      skipped++;
      continue;
    }

    const ext = path.extname(file.fullPath).toLowerCase();
    try {
      let dims;
      if (IMAGE_EXTENSIONS.includes(ext)) {
        dims = await getImageDimensions(file.fullPath);
      } else {
        dims = await getVideoDimensions(file.fullPath);
      }
      manifest[r2Key] = dims;
      console.log(`  ${file.relativePath}: ${dims.width}×${dims.height}`);
      updated++;
    } catch (e) {
      console.warn(`  SKIP ${file.relativePath}: ${e.message}`);
      failed++;
    }
  }

  console.log(`\n--- Done ---`);
  console.log(`Updated: ${updated}  |  Skipped: ${skipped}  |  Failed: ${failed}`);
  console.log(`Total manifest entries: ${Object.keys(manifest).length}`);

  if (updated > 0) {
    await uploadManifest(manifest);
  } else {
    console.log('\nNo changes — skipping upload.');
    console.log('Tip: run with --force to re-read all dimensions.');
  }
}

main().catch(console.error);
