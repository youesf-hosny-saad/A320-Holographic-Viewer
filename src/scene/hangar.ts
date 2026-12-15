// Dark industrial hangar: PBR concrete floor, red/white hazard decals, steel columns + trusses,
// RectAreaLight ceiling strips, "BAY 01" signage, and the cyan scan-grid lattice seen in the references.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { reg } from '../core/registry';
import { DIM } from './dims';

RectAreaLightUniformsLib.init();
const FLOOR_Y = DIM.groundY - 0.35;

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function noiseFill(g: CanvasRenderingContext2D, w: number, h: number, base: number, amp: number, n = 40000) {
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = base + (Math.random() - 0.5) * amp; g.fillStyle = `rgba(${v},${v},${v},0.35)`; const s = 2 + Math.random() * 14; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
}

export function hazardTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#e9e9ec'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#c4161c';
    for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + 256, 256); g.lineTo(i * 64 + 256, 256); g.closePath(); g.fill(); }
    g.globalAlpha = 0.25; g.fillStyle = '#000'; for (let i = 0; i < 1500; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }, true, [1, 1]);
}

export function buildHangar(): THREE.Group {
  const root = new THREE.Group(); root.name = 'hangar';

  // --- concrete floor: albedo + roughness variation (puddle-like glossy patches)
  const albedo = canvasTex(1024, 1024, (g) => noiseFill(g, 1024, 1024, 52, 40), true, [10, 10]);
  const rough = canvasTex(1024, 1024, (g) => { noiseFill(g, 1024, 1024, 150, 110, 30000); for (let i = 0; i < 40; i++) { const x = Math.random() * 1024, y = Math.random() * 1024, r = 30 + Math.random() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(40,40,40,0.8)'); gr.addColorStop(1, 'rgba(40,40,40,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }, false, [10, 10]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.MeshPhysicalMaterial({ map: albedo, roughnessMap: rough, roughness: 1, metalness: 0.15, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true; root.add(floor);

  // --- aircraft platform with glowing cyan edge strips
  const plat = new THREE.Mesh(new THREE.BoxGeometry(34, 0.35, 56), new THREE.MeshStandardMaterial({ color: 0x23282f, metalness: 0.8, roughness: 0.45 }));
  plat.position.set(0, DIM.groundY - 0.175, 0); plat.receiveShadow = true; plat.castShadow = false; root.add(plat);
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#00c8ff').multiplyScalar(2.2) });
  for (const [w, d, x, z] of [[34.4, 0.25, 0, 28], [34.4, 0.25, 0, -28], [0.25, 56.4, 17, 0], [0.25, 56.4, -17, 0]] as const) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), edgeMat); e.position.set(x, DIM.groundY - 0.28, z); reg('env', e, true); root.add(e);
  }

  // --- hazard-stripe corner brackets + lane borders
  const hz = hazardTexture();
  const hmat = (u: number, v: number) => { const m = new THREE.MeshStandardMaterial({ map: hz.clone(), roughness: 0.6, metalness: 0.05 }); m.map!.wrapS = m.map!.wrapT = THREE.RepeatWrapping; m.map!.repeat.set(u, v); m.map!.needsUpdate = true; return m; };
  const bracket = (cx: number, cz: number, sx: number, sz: number) => {
    const a = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), hmat(9 / 1.3 / 1.2, 1)); a.rotation.x = -Math.PI / 2; a.position.set(cx + sx * 4.5, FLOOR_Y + 0.01, cz); root.add(a);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 9), hmat(1, 9 / 1.3 / 1.2)); b.rotation.x = -Math.PI / 2; b.position.set(cx, FLOOR_Y + 0.01, cz + sz * 4.5 - sz * 0.0); root.add(b);
  };
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bracket(-sx * 22, -sz * 33, sx, sz);
  for (const x of [-48, 48]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 120), hmat(1, 60)); l.rotation.x = -Math.PI / 2; l.position.set(x, FLOOR_Y + 0.01, 0); root.add(l); }

  // --- walls with "BAY" signage
  const wallTex = canvasTex(1024, 512, (g) => {
    noiseFill(g, 1024, 512, 38, 24, 8000);
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; for (let x = 0; x < 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y < 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
    g.fillStyle = 'rgba(120,60,20,0.18)'; g.fillRect(0, 0, 1024, 512);
  }, true, [3, 1]);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8, metalness: 0.4, color: 0x9a8a7c });
  const W = 96, H = 34;
  const walls: [number, number, number, number][] = [[0, -W / 2, 0, 0], [0, W / 2, Math.PI, 0], [-W / 2, 0, Math.PI / 2, 0], [W / 2, 0, -Math.PI / 2, 0]];
  for (const [x, z, ry] of [[0, -W / 2, 0], [0, W / 2, Math.PI], [-W / 2, 0, Math.PI / 2], [W / 2, 0, -Math.PI / 2]] as const) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat); w.position.set(x, FLOOR_Y + H / 2, z); w.rotation.y = ry; w.receiveShadow = true; root.add(w);
  }
  void walls;
  const signTex = canvasTex(1024, 512, (g) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 1024, 512);
    g.font = '700 300px Inter, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9eef7'; g.fillText('BAY', 400, 270);
    g.fillStyle = '#5ec8ff'; g.fillText('01', 800, 270);
  });
  for (const [x, z, ry] of [[-30, -W / 2 + 0.2, 0], [34, -W / 2 + 0.2, 0], [-W / 2 + 0.2, 20, Math.PI / 2], [W / 2 - 0.2, -20, -Math.PI / 2]] as const) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, color: new THREE.Color(1.2, 1.2, 1.2) }));
    s.position.set(x, FLOOR_Y + 14, z); s.rotation.y = ry; reg('env', s, true); root.add(s);
  }

  // --- steel columns + diagonal bracing + roof trusses (rust-orange like the references)
  const steel = new THREE.MeshStandardMaterial({ color: 0xb04a1c, roughness: 0.6, metalness: 0.7 });
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  for (const x of [-44, 44]) for (let z = -40; z <= 40; z += 16) {
    addBox(1.1, H, 1.1, x, FLOOR_Y + H / 2, z);
    if (z < 40) { const dz = 16, dy = 20; const len = Math.hypot(dz, dy); const m = addBox(0.35, len, 0.35, x, FLOOR_Y + 12, z + 8); m.rotation.x = Math.atan2(dz, dy); }
  }
  for (const z of [-40, -24, -8, 8, 24, 40]) addBox(92, 1.2, 1.0, 0, FLOOR_Y + H - 3, z);
  for (const x of [-44, -22, 0, 22, 44]) addBox(1.0, 1.2, 92, x, FLOOR_Y + H - 1.5, 0);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = FLOOR_Y + H; root.add(ceil);

  // --- ceiling strip lights: emissive tubes + RectAreaLights (frame of 4 like the reference photo)
  const lightY = FLOOR_Y + 22;
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(4) });
  const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#58e8ff').multiplyScalar(3) });
  const strips: [number, number, number, number, boolean][] = [[0, -9, 28, 0.35, false], [0, 9, 28, 0.35, true], [-14, 0, 0.35, 18, false], [14, 0, 0.35, 18, true], [0, -4.5, 24, 0.25, true], [0, 4.5, 24, 0.25, false]];
  for (const [x, z, w, d, cy] of strips) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), cy ? cyanMat : stripMat); m.position.set(x, lightY, z); reg('env', m, true); root.add(m);
    const rl = new THREE.RectAreaLight(cy ? 0x7fe9ff : 0xffffff, cy ? 4 : 9, w, d); rl.position.set(x, lightY - 0.1, z); rl.rotation.x = -Math.PI / 2; root.add(rl);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(31, 0.4, 21), new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.8, roughness: 0.5 })); frame.position.set(0, lightY + 0.4, 0); root.add(frame);

  // --- cyan scan-grid lattice (holo overlay seen in the reference photos)
  const grid = new THREE.Group();
  const pts: number[] = []; const gs = 6, ext = 42;
  for (let a = -ext; a <= ext; a += gs) {
    pts.push(a, FLOOR_Y + 0.02, -ext, a, FLOOR_Y + 0.02, ext, -ext, FLOOR_Y + 0.02, a, ext, FLOOR_Y + 0.02, a);           // floor
    pts.push(a, FLOOR_Y, -ext, a, FLOOR_Y + 24, -ext, -ext, FLOOR_Y, a, -ext, FLOOR_Y + 24, a);                            // vertical lines on two walls
    pts.push(a, FLOOR_Y + 24, -ext, a, FLOOR_Y + 24, ext, -ext, FLOOR_Y + 24, a, ext, FLOOR_Y + 24, a);                     // ceiling
  }
  for (let y = 0; y <= 24; y += gs) pts.push(-ext, FLOOR_Y + y, -ext, ext, FLOOR_Y + y, -ext, -ext, FLOOR_Y + y, -ext, -ext, FLOOR_Y + y, ext);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lat = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: new THREE.Color('#1e90ff').multiplyScalar(1.4), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  reg('holoGrid', lat, true); grid.add(lat); root.add(grid);

  root.userData.env = 'hangar';
  return root;
}
