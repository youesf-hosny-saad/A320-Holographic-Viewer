// Procedural Airbus A320-200 with sharklets: lofted fuselage, airfoil wings, fin, stabilisers, pylons,
// landing gear, instanced windows / rivets. Every part is a Group so the explode slider can move it.
import * as THREE from 'three';
import { reg, partGroups, pickables } from '../core/registry';
import { QualityCfg } from '../core/look';
import { addSkin, addLines } from './skin';
import { loft, mirrorX, gridLines, mergeLines, Station, circlePoints, ensureOutward } from './geometry';
import { DIM, R, HH, L, fusPoint, zToS, WING } from './dims';
import { makeFuselageLivery, makeFinLivery, PALETTE } from './livery';
import { buildEngine } from './engine';
import { buildInternals } from './internals';
import { buildCabin } from './interior';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface Aircraft { root: THREE.Group; parts: Map<string, THREE.Group>; paint: THREE.MeshPhysicalMaterial; glass: THREE.MeshPhysicalMaterial[]; setLivery: (q: QualityCfg) => void }

export function buildAircraft(q: QualityCfg): Aircraft {
  const root = new THREE.Group(); root.name = 'A320';
  const parts = new Map<string, THREE.Group>();
  const part = (name: string, explode: THREE.Vector3) => {
    const g = new THREE.Group(); g.name = name; g.userData.explode = explode; g.userData.base = new THREE.Vector3();
    root.add(g); parts.set(name, g); partGroups.set(name, g); return g;
  };

  // ---------------------------------------------------------------- materials
  const fusTex = makeFuselageLivery(q.liveryW, q.liveryH);
  const paint = new THREE.MeshPhysicalMaterial({
    map: fusTex, color: 0xffffff, metalness: 0.08, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.0,
  });
  const finPaint = new THREE.MeshPhysicalMaterial({ map: makeFinLivery(1024), metalness: 0.1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  const wingPaint = new THREE.MeshPhysicalMaterial({ color: 0xe6eaef, metalness: 0.1, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.15, side: THREE.DoubleSide });
  const navyPaint = new THREE.MeshPhysicalMaterial({ color: PALETTE.navy, metalness: 0.4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.9, roughness: 0.4 });
  const glassOpts: THREE.MeshPhysicalMaterialParameters = q.transmission
    ? { transmission: 1, ior: 1.5, thickness: 0.05, roughness: 0.02, metalness: 0, color: 0x10161f, attenuationColor: new THREE.Color(0x0a1220), attenuationDistance: 0.3 }
    : { transparent: true, opacity: 0.88, ior: 1.5, roughness: 0.02, metalness: 0.1, color: 0x0b111a, clearcoat: 1 };
  const glass = new THREE.MeshPhysicalMaterial({ ...glassOpts, side: THREE.DoubleSide });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });

  // ---------------------------------------------------------------- fuselage (lofted ellipse sections)
  const fus = part('fuselage', V(0, 0, 0));
  const rowsN = 160, colsN = 72;
  const fpos: number[] = [], fuv: number[] = [], fidx: number[] = [];
  const pt = { x: 0, y: 0, z: 0 };
  for (let r = 0; r <= rowsN; r++) {
    const s = r / rowsN;
    for (let c = 0; c <= colsN; c++) { const a = (c / colsN) * Math.PI * 2; fusPoint(s, a, pt); fpos.push(pt.x, pt.y, pt.z); fuv.push(c / colsN, s); }
  }
  const cols1 = colsN + 1;
  for (let r = 0; r < rowsN; r++) for (let c = 0; c < colsN; c++) { const a = r * cols1 + c, b = a + 1, d = a + cols1, e = d + 1; fidx.push(a, d, b, b, d, e); }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
  fg.setIndex(fidx); fg.userData.grid = { rows: rowsN + 1, cols: cols1 };
  ensureOutward(fg);
  // frames every 3rd ring (ribs), stringers every 4th column; plus window / door outlines
  const frames = gridLines(fg, 3, 4, true);
  const { windowMatrices, windowLines } = makeWindows();
  const doorLines = makeDoorLines();
  addSkin(fus, fg, { part: 'fuselage', real: paint, lines: mergeLines(frames, windowLines, doorLines), tier: 'core', edgeAngle: 30, cast: true });
  // cockpit windscreen panes + passenger windows (glass, instanced)
  const paneGeo = new THREE.ShapeGeometry(roundedRect(0.25, 0.34, 0.07), 8);
  addSkin(fus, paneGeo, { part: 'fuselage', real: glass, matrices: windowMatrices, fill: false, cast: false, pick: false });
  addSkin(fus, makeCockpitGlass(), { part: 'fuselage', real: glass, fill: false, cast: false, pick: false });
  // rivets (instanced) along frames – only visible in photoreal
  addRivets(fus);
  fus.userData.explode = V(0, 0, 0);

  // ---------------------------------------------------------------- wings + sharklets (right, mirrored left)
  const wing = (sign: 1 | -1) => {
    const g = part(sign > 0 ? 'wingR' : 'wingL', V(sign * 6, 0, 0));
    const wg = buildWing();
    const geo = sign > 0 ? wg.geo : mirrorX(wg.geo);
    addSkin(g, geo, { part: 'wing', real: wingPaint, lines: gridLines(geo, 1, 6, true), edgeAngle: 20 });
    const sh = sign > 0 ? wg.sharklet : mirrorX(wg.sharklet);
    addSkin(g, sh, { part: 'sharklet', real: wingPaint, lines: gridLines(sh, 1, 6, true), edgeAngle: 20 });
    // ailerons / flap track fairings (small boxes) as extra detail lines
    const fairings: THREE.Matrix4[] = [];
    for (const [x, z] of [[4.2, -3.2], [7.0, -3.9], [10.5, -4.7], [13.5, -5.4]]) fairings.push(new THREE.Matrix4().makeTranslation(sign * x, wg.yAt(x) - 0.2, z));
    const fg2 = new THREE.CapsuleGeometry(0.13, 1.1, 4, 12); fg2.rotateX(Math.PI / 2);
    addSkin(g, fg2, { part: 'wing', real: wingPaint, matrices: fairings, fillEdge: 1, pick: false, cast: true });
    return g;
  };
  wing(1); wing(-1);

  // ---------------------------------------------------------------- vertical + horizontal tail
  const fin = part('verticalTail', V(0, 4, -2));
  const finGeo = buildFin();
  addSkin(fin, finGeo, { part: 'verticalTail', real: finPaint, lines: gridLines(finGeo, 2, 5, true), edgeAngle: 20 });
  for (const s of [1, -1] as const) {
    const g = part(s > 0 ? 'hStabR' : 'hStabL', V(s * 3, 1, -4));
    const hg = buildHStab(); const geo = s > 0 ? hg : mirrorX(hg);
    addSkin(g, geo, { part: 'hStab', real: wingPaint, lines: gridLines(geo, 1, 5, true), edgeAngle: 20 });
  }

  // ---------------------------------------------------------------- engines (CFM56-5B, 36 fan blades) + pylons
  for (const s of [1, -1] as const) {
    const g = part(s > 0 ? 'engineR' : 'engineL', V(s * 4, -3, 2));
    buildEngine(g, s, q);
    const py = buildPylon(); const geo = s > 0 ? py : mirrorX(py);
    addSkin(g, geo, { part: 'engine', real: darkMetal, lines: gridLines(geo, 1, 6, true), edgeAngle: 20 });
  }

  // ---------------------------------------------------------------- landing gear (nose + 2 mains)
  const gearBuilders: [string, number, number, number][] = [['noseGear', 0, 13.9, 0.5], ['mainGearR', 3.8, 1.3, 0.58], ['mainGearL', -3.8, 1.3, 0.58]];
  for (const [name, x, z, wr] of gearBuilders) {
    const g = part(name, V(Math.sign(x) * 1.5, -4, 0));
    const top = name === 'noseGear' ? -1.95 : -1.55, wy = DIM.groundY + wr;
    const strut = new THREE.CylinderGeometry(0.1, 0.13, top - wy, 16); strut.translate(x, (top + wy) / 2, z);
    const wheel = new THREE.CylinderGeometry(wr, wr, 0.38, 36); wheel.rotateZ(Math.PI / 2);
    const mats: THREE.Matrix4[] = name === 'noseGear' ? [new THREE.Matrix4().makeTranslation(x - 0.3, wy, z), new THREE.Matrix4().makeTranslation(x + 0.3, wy, z)]
      : [new THREE.Matrix4().makeTranslation(x - 0.3, wy, z), new THREE.Matrix4().makeTranslation(x + 0.3, wy, z)];
    const gName = name === 'noseGear' ? 'noseGear' : 'mainGear';
    addSkin(g, strut, { part: gName, real: new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: 1, roughness: 0.25 }), lines: 'edges', edgeAngle: 25, fillEdge: 1 });
    addSkin(g, wheel, { part: gName, real: tyre, matrices: mats, fillEdge: 1, lines: null });
    // wheel rims as thick rings
    const rings: Float32Array[] = mats.flatMap((m) => [-0.19, 0.19].map((o) => circlePoints(m.elements[12] + o, wy, z, wr * 0.98, 32, 'x')));
    addLines(g, mergeLines(...rings), gName, 'holo', 'core');
    // drag-brace + torque links
    const brace = new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8); brace.rotateZ(0.9); brace.translate(x, (top + wy) / 2 + 0.2, z + 0.12);
    addSkin(g, brace, { part: gName, real: darkMetal, lines: 'edges', fillEdge: 1, pick: false });
  }

  // ---------------------------------------------------------------- internals (cables, tanks, avionics) + cabin
  buildInternals(root);
  buildCabin(root, q);

  root.updateMatrixWorld(true);
  return {
    root, parts, paint, glass: [glass],
    setLivery: (qq) => { paint.map?.dispose(); paint.map = makeFuselageLivery(qq.liveryW, qq.liveryH); paint.needsUpdate = true; },
  };
}

// ================================================================= helpers
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}

/** Window placement on the fuselage skin: instance matrices + thick outline segments. */
function makeWindows() {
  const mats: THREE.Matrix4[] = [], lines: number[] = [];
  const outline = roundedRect(0.25, 0.34, 0.07).getPoints(8);
  const skip = (z: number) => DIM.exits.some((e) => Math.abs(z - e.z) < 0.45);
  for (let i = 0; i < DIM.windowsPerSide; i++) {
    const z = DIM.windowZ0 - i * DIM.windowPitch; if (skip(z)) continue;
    for (const side of [1, -1]) {
      const a = Math.acos(0.4 / HH);
      const p = fusPoint(zToS(z), a); const pos = V(side * p.x, p.y, p.z);
      const nrm = V(side * Math.sin(a), Math.cos(a) * 0.9, 0).normalize();
      const m = new THREE.Matrix4().lookAt(nrm, V(0, 0, 0), V(0, 1, 0)); // pane +Z -> outward normal
      m.setPosition(pos.clone().addScaledVector(nrm, 0.004));
      mats.push(m);
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      const w = outline.map((o) => V(o.x, o.y, 0.004).applyQuaternion(q).add(pos));
      for (let k = 0; k < w.length - 1; k++) lines.push(w[k].x, w[k].y, w[k].z, w[k + 1].x, w[k + 1].y, w[k + 1].z);
    }
  }
  return { windowMatrices: mats, windowLines: new Float32Array(lines) };
}

function makeDoorLines(): Float32Array {
  const out: number[] = [];
  const rect = (z: number, w: number, h: number, yTop: number, side: number) => {
    const n = 10; const pts: THREE.Vector3[] = [];
    const edge = (za: number, ya: number, zb: number, yb: number) => { for (let i = 0; i < n; i++) { const t = i / n; const z = za + (zb - za) * t, y = ya + (yb - ya) * t; const a = Math.acos(y / HH); const p = fusPoint(zToS(z), a); pts.push(V(side * p.x * 1.002, p.y, p.z)); } };
    edge(z + w / 2, yTop, z - w / 2, yTop); edge(z - w / 2, yTop, z - w / 2, yTop - h); edge(z - w / 2, yTop - h, z + w / 2, yTop - h); edge(z + w / 2, yTop - h, z + w / 2, yTop);
    pts.push(pts[0]); for (let i = 0; i < pts.length - 1; i++) out.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
  };
  for (const side of [1, -1]) { for (const d of DIM.doors) rect(d.z, d.w, d.h, 0.65, side); for (const e of DIM.exits) rect(e.z, e.w, e.h, 0.55, side); }
  return new Float32Array(out);
}

function makeCockpitGlass(): THREE.BufferGeometry {
  // three panes per side wrapping the nose: front + 2 side panes, built as patches offset from the skin
  const pos: number[] = [], idx: number[] = []; let base = 0;
  const patch = (s0: number, s1: number, a0: number, a1: number, side: number) => {
    const n = 6;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const p = fusPoint(s0 + (s1 - s0) * i / n, a0 + (a1 - a0) * j / n);
      pos.push(side * p.x * 1.003, p.y * 1.003 + 0.0, p.z);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    base += (n + 1) * (n + 1);
  };
  for (const side of [1, -1]) {
    patch(0.953, 0.968, 0.30, 1.0, side);
    patch(0.940, 0.953, 0.9, 1.15, side);
  }
  patch(0.955, 0.972, -0.3, 0.3, 1);  // centre pane across the top-front
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function addRivets(parent: THREE.Object3D) {
  const mats: THREE.Matrix4[] = []; const m = new THREE.Matrix4();
  for (let r = 0; r < 60; r++) {
    const s = 0.15 + (r / 60) * 0.75;
    for (let c = 0; c < 64; c++) {
      const a = (c / 64) * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.2 || Math.abs(a - 1.5 * Math.PI) < 0.2) continue;
      const p = fusPoint(s, a); mats.push(m.clone().makeTranslation(p.x, p.y, p.z));
    }
  }
  const g = new THREE.SphereGeometry(0.012, 4, 3);
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 1, roughness: 0.4 }), mats.length);
  mats.forEach((mm, i) => im.setMatrixAt(i, mm)); im.frustumCulled = false; im.castShadow = false;
  reg('real', im); parent.add(im);
}

function buildWing() {
  const rootX = WING.rootX, tipX = WING.tipX;
  const yAt = WING.y, chordAt = WING.chord, leZ = WING.le;
  const stations: Station[] = [];
  const N = 22;
  for (let i = 0; i < N; i++) {
    const x = THREE.MathUtils.lerp(rootX, tipX, Math.pow(i / (N - 1), 1.0));
    const tw = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(1.5, -3.0, (x - rootX) / (tipX - rootX)));   // washout
    const c = V(0, Math.sin(tw), -Math.cos(tw)).normalize(); const u = V(0, Math.cos(tw), Math.sin(tw)).normalize();
    stations.push({ o: V(x, yAt(x), leZ(x)), c, u, chord: chordAt(x), t: THREE.MathUtils.lerp(0.13, 0.095, (x - rootX) / (tipX - rootX)), m: 0.025 });
  }
  const geo = loft(stations, 36, [false, false]);
  // sharklet: blends the tip airfoil into a near-vertical swept fence 2.4 m tall
  const tip = stations[stations.length - 1];
  const sh: Station[] = [];
  const M = 9;
  for (let i = 0; i <= M; i++) {
    const k = i / M; const roll = -THREE.MathUtils.degToRad(80) * Math.pow(k, 0.8);
    const curve = Math.pow(k, 1.6);
    const x = tipX + 0.28 * Math.sin(k * Math.PI / 2);
    const y = tip.o.y + DIM.sharkletH * curve + 0.02;
    const chord = THREE.MathUtils.lerp(tip.chord, 0.62, Math.pow(k, 0.9));
    const lez = tip.o.z - 1.35 * Math.pow(k, 1.3) ;
    const u = V(-Math.sin(roll), Math.cos(roll), 0).normalize();
    sh.push({ o: V(x, y, lez), c: V(0, 0, -1), u, chord, t: THREE.MathUtils.lerp(0.095, 0.07, k), m: 0.01 * (1 - k) });
  }
  const sharklet = loft(sh, 36, [true, true]);
  sharklet.userData.grid = { rows: sh.length, cols: 37 };
  return { geo, sharklet, yAt };
}

function buildFin() {
  const tan = Math.tan(THREE.MathUtils.degToRad(35));
  const y0 = 0.4, y1 = DIM.groundY + DIM.height; // 7.76
  const st: Station[] = [];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1); const y = THREE.MathUtils.lerp(y0, y1, k);
    st.push({ o: V(0, y, -10.6 - tan * (y - y0) * 0.98), c: V(0, 0, -1), u: V(1, 0, 0), chord: THREE.MathUtils.lerp(7.9, 2.9, k), t: THREE.MathUtils.lerp(0.11, 0.09, k) });
  }
  return loft(st, 36, [false, true]);
}

function buildHStab() {
  const tan = Math.tan(THREE.MathUtils.degToRad(29)), dih = Math.tan(THREE.MathUtils.degToRad(6));
  const st: Station[] = []; const N = 10;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1); const x = THREE.MathUtils.lerp(0.9, 6.25, k);
    st.push({ o: V(x, 0.55 + (x - 0.9) * dih, -12.9 - tan * (x - 0.9)), c: V(0, 0, -1), u: V(0, 1, 0), chord: THREE.MathUtils.lerp(4.2, 1.55, k), t: 0.09 });
  }
  return loft(st, 30, [false, true]);
}

function buildPylon() {
  const st: Station[] = []; const N = 6; const ex = DIM.engineX;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1); const y = THREE.MathUtils.lerp(DIM.engineY + 0.85, -1.05, k);
    st.push({ o: V(ex, y, THREE.MathUtils.lerp(3.2, 1.9, k)), c: V(0, 0, -1), u: V(1, 0, 0), chord: THREE.MathUtils.lerp(4.2, 4.6, k), t: 0.07 });
  }
  return loft(st, 24, [true, true]);
}
