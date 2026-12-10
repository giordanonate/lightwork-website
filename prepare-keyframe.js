const fs = require('fs');
const path = require('path');

const R2 = '';
const SCENES_DIR = 'C:/Users/Nathan Giordano/Desktop/Drive/Projects/Keyframe/Scenes';
const DEPLOY_DIR = path.join(__dirname, 'deploy/keyframe');

const BACK_BTN = `<a href="/keyframe/" id="kf-back">&#8592; All scenes</a>
<style>#kf-back{position:fixed;top:18px;left:20px;z-index:99999;font-family:'Helvetica Neue',Arial,sans-serif;font-size:10px;font-weight:500;letter-spacing:0.14em;text-transform:uppercase;color:#222;text-decoration:none;background:rgba(255,255,255,0.88);padding:7px 12px;border-radius:4px;backdrop-filter:blur(6px);}#kf-back:hover{background:rgba(255,255,255,1);}</style>`;

function injectBackBtn(html) {
  return html.replace('<body>', `<body>\n${BACK_BTN}`);
}

// Per-scene path substitutions: [find, replace] pairs (strings, not regex)
const SCENE_CONFIGS = [
  {
    slug: 'blocks',
    src:  path.join(SCENES_DIR, 'Blocks-Scene/index.html'),
    subs: [],
  },
  {
    slug: 'book',
    src:  path.join(SCENES_DIR, 'Book-Scene/index.html'),
    subs: [
      ["'./Book.glb'", `'${R2}/keyframe/Book-Scene/Book.glb'`],
    ],
  },
  {
    slug: 'computer',
    src:  path.join(SCENES_DIR, 'Computer-Scene/index.html'),
    subs: [
      ["'./texture_3_17832851910588591680.png'",   `'${R2}/keyframe/Computer-Scene/texture_3_17832851910588591680.png'`],
      ["'./texture_0_6672996682974157280-2.png'",  `'${R2}/keyframe/Computer-Scene/texture_0_6672996682974157280-2.png'`],
      ["'./Wood_BaseColor.png'",        `'${R2}/keyframe/Computer-Scene/Wood_BaseColor.png'`],
      ["'./Wood_Normal.png'",           `'${R2}/keyframe/Computer-Scene/Wood_Normal.png'`],
      ["'./Wood_Roughness.png'",        `'${R2}/keyframe/Computer-Scene/Wood_Roughness.png'`],
      ["'./Wood_AmbientOcclusion.png'", `'${R2}/keyframe/Computer-Scene/Wood_AmbientOcclusion.png'`],
      ["'./Metal Galvanized_BaseColor.png'", `'${R2}/keyframe/Computer-Scene/Metal Galvanized_BaseColor.png'`],
      ["'./Metal Galvanized_Normal.png'",    `'${R2}/keyframe/Computer-Scene/Metal Galvanized_Normal.png'`],
      ["'./Metal Galvanized_Roughness.png'", `'${R2}/keyframe/Computer-Scene/Metal Galvanized_Roughness.png'`],
      ["'./logo-glitch.mp4'",    `'${R2}/keyframe/Computer-Scene/logo-glitch.mp4'`],
      ["'./Wood-Desk.glb'",      `'${R2}/keyframe/Computer-Scene/Wood-Desk.glb'`],
      ["'./Metal-Handles.glb'",  `'${R2}/keyframe/Computer-Scene/Metal-Handles.glb'`],
      ["'./Computer-Scene.glb'", `'${R2}/keyframe/Computer-Scene/Computer-Scene.glb'`],
    ],
  },
  {
    slug: 'dog',
    src:  path.join(SCENES_DIR, 'Dog-Scene/index.html'),
    subs: [],
  },
  {
    slug: 'eye',
    src:  path.join(SCENES_DIR, 'Eye-Scene/keyframe_energy_iris.html'),
    subs: [],
  },
  {
    slug: 'grass',
    src:  path.join(SCENES_DIR, 'Grass-Scene/index.html'),
    subs: [
      ["'./hdrmaps-com-Free-LDR-06.jpg'",     `'${R2}/keyframe/Grass-Scene/hdrmaps-com-Free-LDR-06.jpg'`],
      ["'../../Assets/keyframe-logo-2.glb'",  `'${R2}/keyframe/Grass-Scene/keyframe-logo-2.glb'`],
      ["'./Grass-Group-1.glb'", `'${R2}/keyframe/Grass-Scene/Grass-Group-1.glb'`],
      ["'./Grass-Group-2.glb'", `'${R2}/keyframe/Grass-Scene/Grass-Group-2.glb'`],
      ["'./Grass-Group-3.glb'", `'${R2}/keyframe/Grass-Scene/Grass-Group-3.glb'`],
      ["'./Grass-Group-4.glb'", `'${R2}/keyframe/Grass-Scene/Grass-Group-4.glb'`],
      ["'./Grass-Group-5.glb'", `'${R2}/keyframe/Grass-Scene/Grass-Group-5.glb'`],
      ["'./Grass-Group-6.glb'", `'${R2}/keyframe/Grass-Scene/Grass-Group-6.glb'`],
      ["'./clover-group-1.glb'", `'${R2}/keyframe/Grass-Scene/clover-group-1.glb'`],
      ["'./rocks-1.glb'",        `'${R2}/keyframe/Grass-Scene/rocks-1.glb'`],
      ["'./sticks.glb'",         `'${R2}/keyframe/Grass-Scene/sticks.glb'`],
      ["'../../Assets/Flower-1.gltf'", `'${R2}/keyframe/Grass-Scene/Flower-1.gltf'`],
      ["'../../Assets/Flower-2.gltf'", `'${R2}/keyframe/Grass-Scene/Flower-2.gltf'`],
    ],
  },
  {
    slug: 'rock',
    src:  path.join(SCENES_DIR, 'Rock-Scene/index.html'),
    subs: [
      ["'./Rock-9.glb'",  `'${R2}/keyframe/Rock-Scene/Rock-9.glb'`],
      ["'./Rock-10.glb'", `'${R2}/keyframe/Rock-Scene/Rock-10.glb'`],
    ],
  },
  {
    slug: 'tunnel',
    src:  path.join(SCENES_DIR, 'Tunnel-Scene/index.html'),
    subs: [
      [
        '<script src="three.min.js"></script>',
        '<script src="https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js"></script>',
      ],
      [
        "'nategio_a_rotationally_symmetrical_nature_scene_a_tunnel_ligh_72b4f967-5dc6-492e-a69d-0c36a3fb3e65_1.mp4'",
        `'/keyframe/Tunnel-Scene/nategio_a_rotationally_symmetrical_nature_scene_a_tunnel_ligh_72b4f967-5dc6-492e-a69d-0c36a3fb3e65_1.mp4'`,
      ],
      [
        "'nategio_knight_on_horseback_walking_along_mountain_peak_green_c26dc612-cce3-4129-8628-eeabb20be1c1_2.mp4'",
        `'/keyframe/Tunnel-Scene/nategio_knight_on_horseback_walking_along_mountain_peak_green_c26dc612-cce3-4129-8628-eeabb20be1c1_2.mp4'`,
      ],
    ],
  },
];

function processScene({ slug, src, subs }) {
  let html = fs.readFileSync(src, 'utf8');

  for (const [find, replace] of subs) {
    if (!html.includes(find)) {
      console.warn(`  WARN: "${find}" not found in ${slug}`);
    }
    html = html.split(find).join(replace);
  }

  html = injectBackBtn(html);

  const outDir = path.join(DEPLOY_DIR, slug);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  console.log(`wrote  deploy/keyframe/${slug}/index.html`);
}

for (const config of SCENE_CONFIGS) {
  processScene(config);
}

console.log('\nAll scenes prepared.');
