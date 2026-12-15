// Cabin interior: seats (instanced), overhead bins, galleys, floor grid, cockpit blocks and drifting dust.
// "cabin" category = neon wire version; seats also exist as a solid amber version in "coreSolid" for X-ray mode.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { reg } from '../core/registry';
import { QualityCfg } from '../core/look';
import { addSkin, addLines } from './skin';
import { DIM, HH } from './dims';
import particlesV from '../materials/particles.vert?raw';
import particlesF from '../materials/particles.frag?raw';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const dust = { points: null as THREE.Points | null, speeds: new Float32Array(0) };

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g;
}

export function buildCabin(root: THREE.Group, q: QualityCfg) {
  const cab = new THREE.Group(); cab.name = 'cabin'; root.add(cab);
  const seatGeo = mergeGeometries([
    box(0.46, 0.1, 0.46, 0, -0.3, 0), box(0.44, 0.66, 0.09, 0, 0.05, -0.2), box(0.28, 0.16, 0.08, 0, 0.5, -0.2),
    box(0.04, 0.2, 0.4, -0.22, -0.18, 0.02), box(0.04, 0.2, 0.4, 0.22, -0.18, 0.02), box(0.06, 0.4, 0.06, -0.18, -0.52, 0), box(0.06, 0.4, 0.06, 0.18, -0.52, 0),
  ].map((g) => g.toNonIndexed()), false)!;
  const seatM: THREE.Matrix4[] = [];
  for (let r = 0; r < DIM.seatRows; r++) {
    const z = DIM.seatZ0 - r * DIM.seatPitch;
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) seatM.push(new THREE.Matrix4().makeTranslation(side * (0.48 + 0.46 * i), 0, z));
  }
  const solid = new THREE.MeshStandardMaterial({ color: 0x3a2410, emissive: 0xff8a2a, emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.6 });
  addSkin(cab, seatGeo, { part: 'cabin', real: solid, realCat: 'coreSolid', holoCat: 'cabin', matrices: seatM, fillEdge: 1, hideDiagonals: true, cast: false, receive: false, pick: true });

  // overhead bins
  const bins: THREE.Matrix4[] = [];
  for (let r = 0; r < DIM.seatRows; r++) for (const s of [-1, 1]) bins.push(new THREE.Matrix4().makeTranslation(s * 1.18, 1.32, DIM.seatZ0 - r * DIM.seatPitch));
  addSkin(cab, box(0.62, 0.38, 0.72, 0, 0, 0), { part: 'cabin', real: null, holoCat: 'cabin', matrices: bins, fillEdge: 1, tint: undefined });
  // galleys / lavatories (front + rear)
  const galley: THREE.Matrix4[] = [];
  for (const z of [11.9, -10.1]) for (const s of [-1, 1]) galley.push(new THREE.Matrix4().makeTranslation(s * 1.2, -0.1, z));
  addSkin(cab, box(0.7, 1.4, 0.9, 0, 0, 0), { part: 'cabin', real: null, holoCat: 'cabin', matrices: galley, fillEdge: 1 });
  // floor grid + aisle runner lines
  const fl: number[] = []; const fy = -0.72, fx = 1.75, z0 = 12.5, z1 = -11;
  for (let x = -fx; x <= fx + 1e-3; x += 0.35) fl.push(x, fy, z0, x, fy, z1);
  for (let z = z1; z <= z0; z += DIM.seatPitch) fl.push(-fx, fy, z, fx, fy, z);
  addLines(cab, new Float32Array(fl), 'cabin', 'cabin', 'deep');
  addLines(cab, new Float32Array([-0.2, fy + 0.01, z0, -0.2, fy + 0.01, z1, 0.2, fy + 0.01, z0, 0.2, fy + 0.01, z1]), 'cabin', 'cabin', 'core', '#7df9ff');
  // ceiling light strip
  addLines(cab, new Float32Array([0, 1.83, z0, 0, 1.83, z1]), 'cabin', 'cabin', 'glow');

  // cockpit: two seats, centre pedestal, glareshield, instrument panel
  const cockpit: THREE.BufferGeometry[] = [box(0.5, 0.9, 0.5, -0.55, -0.1, 16.5), box(0.5, 0.9, 0.5, 0.55, -0.1, 16.5), box(0.28, 0.3, 1.0, 0, -0.3, 16.9), box(1.7, 0.5, 0.35, 0, 0.35, 17.6), box(1.9, 0.12, 0.45, 0, 0.7, 17.5)];
  addSkin(cab, mergeGeometries(cockpit.map((g) => g.toNonIndexed()), false)!, { part: 'cockpit', real: null, holoCat: 'cabin', fillEdge: 1 });

  // dust particles (THREE.Points) drifting in the cabin volume
  const N = 900; const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N); const sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos.set([(Math.random() - 0.5) * 3.4, -0.6 + Math.random() * 2.2, -11 + Math.random() * 24], i * 3);
    size[i] = 0.03 + Math.random() * 0.05; alpha[i] = 0.3 + Math.random() * 0.7;
    sp.set([(Math.random() - 0.5) * 0.06, 0.02 + Math.random() * 0.05, (Math.random() - 0.5) * 0.1], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: particlesV, fragmentShader: particlesF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 900 }, uColor: { value: new THREE.Color('#7fe9ff') }, uOpacity: { value: 0.9 } } });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; reg('cabin', pts, true); cab.add(pts);
  dust.points = pts; dust.speeds = sp;
}

export function tickDust(dt: number, scale: number) {
  const p = dust.points; if (!p) return;
  (p.material as THREE.ShaderMaterial).uniforms.uScale.value = scale;
  const a = p.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i) + dust.speeds[i * 3] * dt, y = a.getY(i) + dust.speeds[i * 3 + 1] * dt, z = a.getZ(i) + dust.speeds[i * 3 + 2] * dt;
    if (y > 1.7) y = -0.6; if (Math.abs(x) > 1.7) x = -Math.sign(x) * 1.6; if (z > 13) z = -11; if (z < -11) z = 13;
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true;
}
