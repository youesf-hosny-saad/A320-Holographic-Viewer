// Parametric geometry helpers: airfoil lofting, grid-line extraction, barycentric edge attributes.
import * as THREE from 'three';

/** One cross-section of a lofted body (wing rib, fin rib, fan-blade section, pylon section...). */
export interface Station {
  o: THREE.Vector3;      // leading-edge point
  c: THREE.Vector3;      // unit chord direction (LE -> TE)
  u: THREE.Vector3;      // unit "up" direction (thickness direction), perpendicular to c
  chord: number;         // chord length (m)
  t: number;             // thickness ratio (0.12 = NACA xx12)
  m?: number;            // max camber ratio
}

/** Closed NACA-4-digit-style loop: starts at trailing edge, runs over the upper surface to the LE and back along the lower surface. */
export function airfoilLoop(n: number, t: number, m = 0): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * Math.PI * 2;
    const x = (1 + Math.cos(th)) / 2;              // 1 -> 0 -> 1 (cosine spacing clusters points at LE/TE)
    const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = m * 4 * x * (1 - x);                // parabolic camber line
    pts.push({ x, y: yc + (th < Math.PI ? yt : -yt) });
  }
  pts[n] = { ...pts[0] };                          // exact closure
  return pts;
}

/** Loft airfoil stations into an indexed grid mesh. rows = stations, cols = n+1. userData.grid keeps the topology. */
export function loft(stations: Station[], n = 40, capEnds: [boolean, boolean] = [true, true]): THREE.BufferGeometry {
  const rows = stations.length, cols = n + 1;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const tmp = new THREE.Vector3();
  stations.forEach((s, r) => {
    const loop = airfoilLoop(n, s.t, s.m ?? 0);
    loop.forEach((p, c) => {
      tmp.copy(s.o).addScaledVector(s.c, p.x * s.chord).addScaledVector(s.u, p.y * s.chord);
      pos.push(tmp.x, tmp.y, tmp.z);
      uv.push(c / n, r / (rows - 1));
    });
  });
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < n; c++) {
    const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  // end caps: fan around the loop centroid so tips/roots are closed solids
  const addCap = (r: number) => {
    const base = pos.length / 3;
    let cx = 0, cy = 0, cz = 0;
    for (let c = 0; c < n; c++) { const i = (r * cols + c) * 3; cx += pos[i]; cy += pos[i + 1]; cz += pos[i + 2]; }
    pos.push(cx / n, cy / n, cz / n); uv.push(0.5, r / (rows - 1));
    for (let c = 0; c < n; c++) idx.push(base, r * cols + c + 1, r * cols + c);
  };
  if (capEnds[0]) addCap(0);
  if (capEnds[1]) addCap(rows - 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.grid = { rows, cols };
  return ensureOutward(g);
}

/** Flip triangle winding if the mesh normals point inward (robust against hand-derived winding mistakes). */
export function ensureOutward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox();
  const centre = g.boundingBox!.getCenter(new THREE.Vector3());
  const p = g.attributes.position, ix = g.index!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  let score = 0;
  for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2));
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(centre);
    score += n.dot(m);
  }
  if (score < 0) for (let i = 0; i < ix.count; i += 3) { const t1 = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t1); }
  g.computeVertexNormals();
  return g;
}

/** Mirror a geometry across the X=0 plane (keeps outward winding). */
export function mirrorX(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const m = g.clone();
  const p = m.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
  const ix = m.index!;
  for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); }
  m.computeVertexNormals();
  m.userData.grid = g.userData.grid;
  return m;
}

/**
 * Extract structural lines (frames / ribs and stringers) from a gridded mesh.
 * rowStep: every n-th row becomes a closed ring; colStep: every n-th column becomes a longitudinal line.
 */
export function gridLines(g: THREE.BufferGeometry, rowStep: number, colStep: number, closed = true): Float32Array {
  const { rows, cols } = g.userData.grid as { rows: number; cols: number };
  const p = g.attributes.position;
  const out: number[] = [];
  const push = (i: number, j: number) => out.push(p.getX(i), p.getY(i), p.getZ(i), p.getX(j), p.getY(j), p.getZ(j));
  if (rowStep > 0) for (let r = 0; r < rows; r += rowStep) for (let c = 0; c < cols - 1; c++) push(r * cols + c, r * cols + c + 1);
  if (colStep > 0) for (let c = 0; c < cols - (closed ? 1 : 0); c += colStep) for (let r = 0; r < rows - 1; r++) push(r * cols + c, (r + 1) * cols + c);
  return new Float32Array(out);
}

/**
 * Convert to a non-indexed mesh with a barycentric attribute. For every triangle the LONGEST edge (the quad
 * diagonal in a gridded mesh) is masked by adding +10 to its opposite barycentric component, so the shader
 * draws clean quad outlines without triangle diagonals.
 */
export function toBary(src: THREE.BufferGeometry, hideDiagonals = true): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  const p = g.attributes.position;
  const bary = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < p.count; t += 3) {
    a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1); c.fromBufferAttribute(p, t + 2);
    const lab = a.distanceToSquared(b), lbc = b.distanceToSquared(c), lca = c.distanceToSquared(a);
    let hide = -1;
    if (hideDiagonals) hide = lbc >= lab && lbc >= lca ? 0 : lca >= lab ? 1 : 2; // edge opposite vertex `hide`
    for (let v = 0; v < 3; v++) {
      const o = (t + v) * 3;
      bary[o + v] = 1;
      if (hide >= 0) bary[o + hide] += 10;
    }
  }
  g.setAttribute('aBary', new THREE.BufferAttribute(bary, 3));
  return g;
}

export function circlePoints(cx: number, cy: number, cz: number, r: number, n: number, axis: 'x' | 'y' | 'z'): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const f = (a: number) => axis === 'z' ? [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz]
      : axis === 'y' ? [cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r] : [cx, cy + Math.cos(a) * r, cz + Math.sin(a) * r];
    out.push(...f(a0), ...f(a1));
  }
  return new Float32Array(out);
}

export function mergeLines(...arrs: Float32Array[]): Float32Array {
  const n = arrs.reduce((s, a) => s + a.length, 0);
  const out = new Float32Array(n);
  let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
}

/** Transform a flat line-segment position array by a matrix (returns a new array). */
export function transformLines(src: Float32Array, m: THREE.Matrix4): Float32Array {
  const out = new Float32Array(src.length), v = new THREE.Vector3();
  for (let i = 0; i < src.length; i += 3) { v.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(m); out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; }
  return out;
}
