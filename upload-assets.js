require('dotenv').config();
const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.CF_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.CF_ACCESS_KEY_ID,
    secretAccessKey: process.env.CF_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.CF_BUCKET_NAME;

const CONTENT_TYPES = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
};

async function exists(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch { return false; }
}

const FORCE = process.argv.includes('--force');

async function upload(localPath, r2Key) {
  if (!FORCE && await exists(r2Key)) {
    console.log(`skip  ${r2Key}`);
    return;
  }
  // fall back to the destination key's extension, for source files saved without one
  const ext = (path.extname(localPath) || path.extname(r2Key)).toLowerCase();
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: r2Key,
    Body: fs.readFileSync(localPath),
    ContentType: CONTENT_TYPES[ext] || 'application/octet-stream',
  }));
  console.log(`up    ${r2Key}`);
}

async function uploadDir(localDir, r2Prefix) {
  const entries = fs.readdirSync(localDir, { withFileTypes: true });
  for (const e of entries) {
    const localPath = path.join(localDir, e.name);
    const r2Key = `${r2Prefix}/${e.name}`;
    if (e.isDirectory()) {
      await uploadDir(localPath, r2Key);
    } else if (CONTENT_TYPES[path.extname(e.name).toLowerCase()]) {
      await upload(localPath, r2Key);
    }
  }
}

// Default run does Full-Length and Selected-Work, as before. Pass --dir and
// --prefix to send any one folder somewhere specific, or --file and --key for a
// single object:
//   node upload-assets.js --dir "Portfolio-Content/Silicon Mania" --prefix "Silicon Mania"
//   node upload-assets.js --file "Hero/Silicon-Mania/SM-Logo.svg" --key "logos/silicon-mania.svg"
function arg(name) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : null;
}

async function main() {
  const dir = arg('dir');
  const file = arg('file');

  if (file) {
    const key = arg('key');
    if (!key) throw new Error('--file needs --key');
    await upload(path.join(__dirname, file), key);
    console.log('Done.');
    return;
  }

  if (dir) {
    const prefix = arg('prefix');
    if (!prefix) throw new Error('--dir needs --prefix');
    console.log('Uploading ' + dir + ' -> ' + prefix + '/ ...');
    await uploadDir(path.join(__dirname, dir), prefix);
    console.log('Done.');
    return;
  }

  console.log('Uploading Full-Length...');
  await uploadDir(path.join(__dirname, 'Full-Length'), 'Full-Length');

  console.log('\nUploading Selected-Work...');
  await uploadDir(path.join(__dirname, 'Selected-Work'), 'Selected-Work');

  console.log('\nDone.');
}

main().catch(console.error);
