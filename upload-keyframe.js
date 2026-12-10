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
  '.mp4':  'video/mp4',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.glb':  'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin':  'application/octet-stream',
  '.hdr':  'image/vnd.radiance',
};

const FORCE = process.argv.includes('--force');
const SCENES_DIR = 'C:/Users/Nathan Giordano/Desktop/Drive/Projects/Keyframe/Scenes';
const ASSETS_DIR = 'C:/Users/Nathan Giordano/Desktop/Drive/Projects/Keyframe/Assets';
const CLIPS_DIR  = 'C:/Users/Nathan Giordano/Desktop/Drive/Projects/Keyframe';

async function exists(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch { return false; }
}

async function upload(localPath, r2Key) {
  if (!FORCE && await exists(r2Key)) {
    console.log(`skip  ${r2Key}`);
    return;
  }
  const ext = path.extname(localPath).toLowerCase();
  const body = fs.readFileSync(localPath);
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: r2Key,
    Body: body,
    ContentType: CONTENT_TYPES[ext] || 'application/octet-stream',
  }));
  console.log(`up    ${r2Key}  (${(body.length / 1024 / 1024).toFixed(1)} MB)`);
}

// Files to upload per scene (only what's actually referenced in HTML)
const SCENE_ASSETS = {
  'Book-Scene':     ['Book.glb'],
  'Computer-Scene': [
    'texture_3_17832851910588591680.png',
    'texture_0_6672996682974157280-2.png',
    'Wood_BaseColor.png',
    'Wood_Normal.png',
    'Wood_Roughness.png',
    'Wood_AmbientOcclusion.png',
    'Metal Galvanized_BaseColor.png',
    'Metal Galvanized_Normal.png',
    'Metal Galvanized_Roughness.png',
    'logo-glitch.mp4',
    'Wood-Desk.glb',
    'Metal-Handles.glb',
    'Computer-Scene.glb',
  ],
  'Grass-Scene': [
    'hdrmaps-com-Free-LDR-06.jpg',
    'keyframe-logo-2.glb',
    'Grass-Group-1.glb',
    'Grass-Group-2.glb',
    'Grass-Group-3.glb',
    'Grass-Group-4.glb',
    'Grass-Group-5.glb',
    'Grass-Group-6.glb',
    'clover-group-1.glb',
    'rocks-1.glb',
    'sticks.glb',
  ],
  'Rock-Scene': ['Rock-9.glb', 'Rock-10.glb'],
  'Tunnel-Scene': [
    'nategio_a_rotationally_symmetrical_nature_scene_a_tunnel_ligh_72b4f967-5dc6-492e-a69d-0c36a3fb3e65_1.mp4',
    'nategio_knight_on_horseback_walking_along_mountain_peak_green_c26dc612-cce3-4129-8628-eeabb20be1c1_2.mp4',
  ],
};

// Flower files live only in Assets/ — upload under Grass-Scene prefix
const FLOWER_ASSETS = ['Flower-1.gltf', 'Flower-2.gltf'];

// Preview clip videos for the index page
const CLIPS = [
  'Blocks-Clip.mp4',
  'Books-Clip.mp4',
  'Computer-Clip.mp4',
  'Eye-Clip.mp4',
  'Puppy-Clip.mp4',
  'Rock-Simulation.mp4',
  'Tunnel-Clip.mp4',
];

async function main() {
  // Scene assets
  for (const [scene, files] of Object.entries(SCENE_ASSETS)) {
    console.log(`\nUploading ${scene}...`);
    for (const file of files) {
      const localPath = path.join(SCENES_DIR, scene, file);
      if (!fs.existsSync(localPath)) {
        console.warn(`MISSING ${localPath}`);
        continue;
      }
      await upload(localPath, `keyframe/${scene}/${file}`);
    }
  }

  // Flower files from Assets/ → stored under Grass-Scene prefix on R2
  console.log('\nUploading Flower assets...');
  for (const file of FLOWER_ASSETS) {
    const localPath = path.join(ASSETS_DIR, file);
    if (!fs.existsSync(localPath)) {
      console.warn(`MISSING ${localPath}`);
      continue;
    }
    await upload(localPath, `keyframe/Grass-Scene/${file}`);
  }

  // Clip previews
  console.log('\nUploading clip previews...');
  for (const file of CLIPS) {
    const localPath = path.join(CLIPS_DIR, file);
    if (!fs.existsSync(localPath)) {
      console.warn(`MISSING ${localPath}`);
      continue;
    }
    await upload(localPath, `keyframe/clips/${file}`);
  }

  console.log('\nDone.');
}

main().catch(console.error);
