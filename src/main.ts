// A320 holographic production viewer — entry point.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clearRegistry, cats, partGroups } from './core/registry';
import { settings, U, QUALITY } from './core/look';
import { ModeManager, ModeId, DEFAULT_ENV } from './core/modes';
import { buildAircraft, Aircraft } from './scene/aircraft';
import { Environments } from './scene/environments';
import { tickDust } from './scene/interior';
import { Pipeline } from './postprocessing/pipeline';
import { CameraPaths } from './cameraPaths/paths';
import { Picking } from './ui/picking';
import { buildHud } from './ui/hud';
import { refreshLook, setLineResolution, tickLook } from './materials/holo';
import { loadAircraftGLB } from './loaders/gltf';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const status = document.getElementById('status')!;
const qs = new URLSearchParams(location.search);
if (qs.get('q') && QUALITY[qs.get('q')!]) settings.quality = qs.get('q') as any;
let q = QUALITY[settings.quality];

// ------------------------------------------------------------------ renderer (WebGL2)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.localClippingEnabled = true;
renderer.setClearColor(0x000000, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 4000);
camera.position.set(30, 8, 34);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.06; controls.minDistance = 1.2; controls.maxDistance = 120; controls.target.set(0, -1, 0);

// ------------------------------------------------------------------ build content
clearRegistry();
let aircraft: Aircraft = buildAircraft(q);
scene.add(aircraft.root);
const envs = new Environments(scene, renderer, q);
const modes = new ModeManager(scene);
const pipeline = new Pipeline(renderer, scene, camera, q);
pipeline.hideForDepth = [envs.sky.clouds, envs.sky.contrail, envs.sky.dome, envs.sky.flare];
const paths = new CameraPaths(camera, controls);
const picking = new Picking(canvas, camera);

applyGlassQuality();
function applyGlassQuality() {
  for (const g of aircraft.glass) {
    if (q.transmission) { g.transmission = 1; g.transparent = false; g.opacity = 1; } else { g.transmission = 0; g.transparent = true; g.opacity = 0.88; }
    g.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ mode / env / camera control
const CAM_PRESET: Record<ModeId, { pos: [number, number, number]; tgt: [number, number, number]; fov: number }> = {
  1: { pos: [30, 7, 34], tgt: [0, -1, 0], fov: 45 },
  2: { pos: [10.5, -0.6, 10.5], tgt: [5.2, -2.3, 2], fov: 42 },
  3: { pos: [10.5, -0.6, 10.5], tgt: [5.2, -2.3, 2], fov: 42 },
  4: { pos: [0, 0.3, 13.2], tgt: [0, 0.2, -4], fov: 78 },
  5: { pos: [-26, 9, -30], tgt: [0, -1, 0], fov: 36 },
};
let tween: { t: number; p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; f0: number; f1: number } | null = null;
function flyTo(m: ModeId) {
  const c = CAM_PRESET[m];
  tween = { t: 0, p0: camera.position.clone(), p1: new THREE.Vector3(...c.pos), t0: controls.target.clone(), t1: new THREE.Vector3(...c.tgt), f0: camera.fov, f1: c.fov };
}

const hud = buildHud({
  setMode, setEnv, setQuality, loadGLB,
  setTime: (h) => { envs.sky.setTimeOfDay(h); envs.applySun(); clearTimeout(rebake); rebake = window.setTimeout(() => envs.rebakeSky(), 250); },
  setExplode: (v) => explode(v),
  setHeat: (v) => { settings.heat = v; modes.go(modes.mode, v); },
  playPath: (n) => { tween = null; paths.play(n); },
  stopPath: () => paths.stop(),
  setFov: (v) => { camera.fov = v; camera.updateProjectionMatrix(); },
  exposure: (v) => (renderer.toneMappingExposure = v),
});
let rebake = 0;

function setMode(m: ModeId) {
  paths.stop();
  if (m === 3) settings.heat = true; else if (m === 2) settings.heat = false;
  modes.go(m, settings.heat);
  setEnv(DEFAULT_ENV[m]); settings.env = DEFAULT_ENV[m];
  flyTo(m);
  const f = pipeline.flags;
  f.selective = m === 2 || m === 3 || m === 4; f.gtao = m === 1; f.dof = m === 5; f.motion = m === 5 ? 0.7 : 0; f.bloomStrength = f.selective ? 1 : 0.8;
  controls.autoRotate = m === 5; controls.autoRotateSpeed = -0.35;
  picking.enabled = m !== 5;
  hud.highlight(m);
  hud.gui.controllersRecursive().forEach((c) => c.updateDisplay());
}
function setEnv(e: 'hangar' | 'studio' | 'sky') { envs.set(e); settings.env = e; }
function explode(v: number) { settings.explode = v; for (const g of partGroups.values()) { const e = g.userData.explode as THREE.Vector3; if (e) g.position.copy(e).multiplyScalar(v * 1.6); } }
function setQuality(name: string) {
  settings.quality = name as any; q = QUALITY[name]; pipeline.setQuality(q); envs.setQuality(q); aircraft.setLivery(q); applyGlassQuality();
  pipeline.hideForDepth = [envs.sky.clouds, envs.sky.contrail, envs.sky.dome, envs.sky.flare];
  modes.initClipping();
}
async function loadGLB(file: File) {
  status.textContent = `Loading ${file.name} …`;
  try {
    const url = URL.createObjectURL(file); const g = await loadAircraftGLB(renderer, url); URL.revokeObjectURL(url);
    aircraft.root.visible = false; scene.add(g); modes.initClipping(); modes.snap(modes.mode, settings.heat); refreshLook();
    status.textContent = `Loaded ${file.name}`;
  } catch (e) { status.textContent = `GLB failed: ${(e as Error).message}`; }
}
if (qs.get('glb')) fetch(qs.get('glb')!).then((r) => r.blob()).then((b) => loadGLB(new File([b], 'model.glb')));

// ------------------------------------------------------------------ init
modes.initClipping(); refreshLook();
envs.set('hangar'); modes.snap(1);
setMode((Number(qs.get('mode')) || 1) as ModeId);
if (tween) { tween.t = 1; camera.position.copy(tween.p1); controls.target.copy(tween.t1); camera.fov = tween.f1; camera.updateProjectionMatrix(); tween = null; }
function resize() {
  const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix();
  pipeline.setSize(w, h); setLineResolution(w * q.pixelRatio, h * q.pixelRatio);
}
addEventListener('resize', resize); resize();
status.textContent = (navigator as any).gpu
  ? 'WebGPU detected — this build renders via WebGL2 (ShaderMaterial/EffectComposer path); see README → WebGPU.' : 'Renderer: WebGL2 · keys 1–5 modes · H heat · Esc stop path · drop a .glb to replace the model';
document.getElementById('loading')!.style.opacity = '0'; setTimeout(() => document.getElementById('loading')?.remove(), 800);

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock(); let t = 0; const heatSprites: THREE.Sprite[] = [];
for (const o of cats.get('coreHeat') ?? []) if ((o as THREE.Sprite).isSprite) { o.userData.base = o.scale.x; heatSprites.push(o as THREE.Sprite); }
(window as any).__viewer = { setMode, setEnv, explode, camera, controls, scene, renderer, modes, pipeline, paths, setQuality };

function tick(dtIn?: number) {
  const dt = dtIn ?? Math.min(clock.getDelta(), 0.05); t += dt;
  tickLook(t); modes.update(dt); paths.update(dt);
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 1.6); const e = THREE.MathUtils.smootherstep(tween.t, 0, 1);
    camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e);
    camera.fov = THREE.MathUtils.lerp(tween.f0, tween.f1, e); camera.updateProjectionMatrix(); if (tween.t >= 1) tween = null;
  }
  controls.update();
  for (const s of heatSprites) s.scale.setScalar(s.userData.base * (1 + 0.12 * Math.sin(t * 5 + s.userData.pulse)));
  if (modes.mode === 5) { aircraft.root.rotation.z = Math.sin(t * 0.45) * 0.07; aircraft.root.position.y = Math.sin(t * 0.6) * 0.25; }
  else { aircraft.root.rotation.z = 0; aircraft.root.position.y = 0; }
  const pxScale = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  if (modes.mode === 4) tickDust(dt, pxScale);
  camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  envs.update(t, camera, dt, pxScale);
  if (modes.mode === 5) pipeline.bokeh.uniforms['focus'].value = camera.position.distanceTo(controls.target) * 0.98;
  picking.update();
  pipeline.render(dt, t);
}
function frame() { tick(); requestAnimationFrame(frame); }
// ?paused=1 lets automated tests drive the clock: __viewer.step(n, dt) then read the canvas.
if (qs.get('paused')) (window as any).__viewer.step = (n = 1, dt = 0.05) => { for (let i = 0; i < n; i++) tick(dt); return renderer.domElement.toDataURL('image/png'); };
else frame();
