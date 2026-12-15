// CFM56-5B style turbofan: nacelle lathe, 36 instanced fan blades, spinner, 5 compressor + 3 turbine stages (instanced),
// core cowl, exhaust plug, and a separate noise-animated "heat" core. Built inside a THREE.LOD (full / simplified).
import * as THREE from 'three';
import { reg } from '../core/registry';
import { QualityCfg } from '../core/look';
import { addSkin, addLines } from './skin';
import { loft, gridLines, circlePoints, mergeLines, Station } from './geometry';
import { DIM } from './dims';
import { heatMaterial, holoFill } from '../materials/holo';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const FAN_BLADES = 36;           // CFM56-5B fan (V2500 would be 22 – change here if your photos show IAE engines)

function lathe(pts: [number, number][], segs: number, smooth = 80): THREE.BufferGeometry {
  const v2 = pts.map(([r, z]) => new THREE.Vector2(r, z));
  const sp = smooth > 0 ? new THREE.SplineCurve(v2).getPoints(smooth) : v2;
  const g = new THREE.LatheGeometry(sp.map((p) => new THREE.Vector2(Math.max(p.x, 0.0001), p.y)), segs);
  g.rotateX(Math.PI / 2);                              // lathe axis Y -> engine axis Z
  g.userData.grid = { rows: segs + 1, cols: sp.length };
  return g;
}

function blade(rIn: number, rOut: number, chordIn: number, chordOut: number, bIn: number, bOut: number, t: number, nSt = 6, nPts = 14) {
  const st: Station[] = [];
  for (let i = 0; i < nSt; i++) {
    const k = i / (nSt - 1); const r = THREE.MathUtils.lerp(rIn, rOut, k);
    const b = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(bIn, bOut, k)); const ch = THREE.MathUtils.lerp(chordIn, chordOut, k);
    const c = V(Math.sin(b), 0, -Math.cos(b)), u = V(Math.cos(b), 0, Math.sin(b));
    st.push({ o: V(0, r, 0).addScaledVector(c, -ch / 2), c, u, chord: ch, t, m: 0.05 });
  }
  return loft(st, nPts, [false, true]);
}

const ring = (n: number, z: number) => Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeRotationZ((i / n) * Math.PI * 2).setPosition(0, 0, z));
// matrices: translate along z first, then rotate around the axis
function ringMatrices(n: number, z: number) {
  return Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeTranslation(0, 0, z).multiply(new THREE.Matrix4().makeRotationZ((i / n) * Math.PI * 2)));
}

export function buildEngine(partGroup: THREE.Group, side: 1 | -1, q: QualityCfg) {
  const lod = new THREE.LOD();
  lod.position.set(side * DIM.engineX, DIM.engineY, DIM.engineZ);
  partGroup.add(lod);
  const hi = new THREE.Group(), lo = new THREE.Group();
  lod.addLevel(hi, 0); lod.addLevel(lo, 75);

  const nacelleMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef1f5, metalness: 0.15, roughness: 0.32, anisotropy: 0.85, anisotropyRotation: Math.PI / 2, clearcoat: 0.25,
    clearcoatRoughness: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.2,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x20242a, metalness: 0.95, roughness: 0.42, side: THREE.DoubleSide });
  const titanium = new THREE.MeshStandardMaterial({ color: 0x8c8f96, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });

  // ---- nacelle shell (inner duct + lip + outer skin)
  const nacProfile: [number, number][] = [[0.70, -1.5], [0.74, -0.4], [0.80, 0.6], [0.82, 1.4], [0.83, 1.9], [0.88, 2.2], [0.96, 2.15], [1.0, 1.7], [1.02, 0.9], [1.0, 0], [0.93, -0.8], [0.80, -1.45]];
  for (const [grp, segs, smooth] of [[hi, 72, 90], [lo, 32, 30]] as const) {
    const nac = lathe(nacProfile, segs, smooth);
    const step = Math.max(1, Math.round(nac.userData.grid.cols / 26));
    const lines = gridLines(nac, Math.max(1, Math.round(segs / 12)), step, false);   // meridians + rings ("nacelle rings")
    addSkin(grp, nac, { part: 'engine', real: nacelleMat, lines, tier: 'core', fillEdge: 0.35, hideDiagonals: true });
    const core = lathe([[0.18, 0.6], [0.38, 0.4], [0.47, -0.2], [0.47, -1.2], [0.42, -2.1], [0.34, -2.7], [0.2, -3.1], [0.04, -3.3]], Math.round(segs * 0.7), 40);
    addSkin(grp, core, { part: 'engine', real: dark, lines: gridLines(core, 0, 4, false), tier: 'glow', fillEdge: 0.6 });
    // exhaust plug: bright titanium
    const plug = lathe([[0.3, -2.6], [0.24, -3.0], [0.12, -3.35], [0.01, -3.6]], 32, 20); plug.translate(0, 0, 0);
    addSkin(grp, plug, { part: 'engine', real: titanium, lines: null, fillEdge: 0.5 });
  }

  // ---- spinner
  const spinner = lathe([[0.0, 1.95], [0.09, 1.9], [0.17, 1.72], [0.23, 1.48], [0.25, 1.3], [0.25, 1.1]], 40, 30);
  addSkin(hi, spinner, { part: 'engine', real: titanium, lines: gridLines(spinner, 5, 0, false), fillEdge: 0.8 });

  // ---- 36 fan blades (instanced) at the fan face
  const fanGeo = blade(0.24, 0.80, 0.15, 0.24, 58, 28, 0.045);
  addSkin(hi, fanGeo, { part: 'engine', real: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.28, side: THREE.DoubleSide }),
    matrices: ringMatrices(FAN_BLADES, 1.3), fillEdge: 1.0, hideDiagonals: true });
  // fan-case ring + outlet guide vanes (lines)
  addLines(hi, mergeLines(circlePoints(0, 0, 1.3, 0.81, 72, 'z'), circlePoints(0, 0, 1.3, 0.25, 36, 'z'), circlePoints(0, 0, 0.9, 0.8, 72, 'z')), 'engine', 'holo', 'core');

  // ---- compressor + turbine stages (shown through the cowl in holo / x-ray mode)
  const stages: { z: number; r0: number; r1: number; n: number }[] = [
    { z: 0.95, r0: 0.18, r1: 0.52, n: 44 }, { z: 0.65, r0: 0.2, r1: 0.48, n: 48 }, { z: 0.35, r0: 0.22, r1: 0.44, n: 52 }, { z: 0.05, r0: 0.23, r1: 0.41, n: 56 }, { z: -0.25, r0: 0.24, r1: 0.38, n: 60 },
    { z: -1.4, r0: 0.2, r1: 0.42, n: 64 }, { z: -1.85, r0: 0.18, r1: 0.4, n: 60 }, { z: -2.3, r0: 0.14, r1: 0.35, n: 54 },
  ];
  const stageLines: Float32Array[] = [new Float32Array([0, 0, 1.3, 0, 0, -3.3])];
  stages.forEach((s, i) => {
    const bg = blade(s.r0, s.r1, 0.09, 0.07, 50, 35, 0.05, 4, 10);
    addSkin(hi, bg, { part: 'engine', real: null, holoCat: 'coreWire', matrices: ringMatrices(s.n, s.z), fillEdge: 1.0, tint: i < 5 ? undefined : '#ffb38a' });
    stageLines.push(circlePoints(0, 0, s.z, s.r0, 28, 'z'), circlePoints(0, 0, s.z, s.r1, 40, 'z'));
  });
  addLines(hi, mergeLines(...stageLines), 'engine', 'coreWire', 'glow');
  // bypass splitter + nacelle internal frames
  addLines(hi, mergeLines(...[0.2, -0.5, -1.0, -1.4].map((z) => circlePoints(0, 0, z, 0.76, 48, 'z'))), 'engine', 'coreWire', 'deep');

  // ---- heat core: noise-animated additive shell + soft volume sprites
  const heatGeo = lathe([[0.1, 0.9], [0.4, 0.6], [0.44, -0.2], [0.44, -1.2], [0.4, -2.0], [0.32, -2.7], [0.16, -3.2], [0.02, -3.5]], 48, 40);
  const heat = new THREE.Mesh(heatGeo, heatMaterial()); heat.renderOrder = 4; heat.frustumCulled = false;
  reg('coreHeat', heat, true); hi.add(heat);
  const spriteTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,200,90,0.95)'); gr.addColorStop(0.35, 'rgba(255,80,20,0.5)'); gr.addColorStop(1, 'rgba(255,20,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  for (const [z, s] of [[-0.5, 1.6], [-1.5, 1.9], [-2.5, 1.5], [-3.6, 1.1]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
    sp.position.set(0, 0, z); sp.scale.setScalar(s); sp.userData.pulse = Math.random() * 6;
    reg('coreHeat', sp, true); hi.add(sp);
  }
}
