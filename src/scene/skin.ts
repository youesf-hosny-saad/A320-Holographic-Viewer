// addSkin(): turns one geometry into the three coexisting representations used by the viewer:
//   1. a physically based "real" mesh,   2. a barycentric holo fill mesh,   3. a thick-line feature-edge overlay.
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { reg, pickables } from '../core/registry';
import { holoFill, holoLine, Tier } from '../materials/holo';
import { toBary } from './geometry';
import { settings } from '../core/look';

export interface SkinOpts {
  part: string;
  real?: THREE.Material | null;           // physical material (null => wire only)
  holoCat?: string;                       // category of holo fill + lines (default 'holo')
  lines?: Float32Array | 'edges' | null;  // custom segment list, auto feature edges (25°), or none
  edgeAngle?: number;
  tier?: Tier;
  lineColor?: string;
  fillEdge?: number;                      // barycentric edge strength; undefined => global density (skin)
  fill?: boolean;                         // draw the barycentric fill mesh (default true)
  tint?: string;                          // X-ray colour override
  matrices?: THREE.Matrix4[];             // instancing
  cast?: boolean; receive?: boolean;
  hideDiagonals?: boolean;
  realCat?: string;
  pick?: boolean;
}

export function addSkin(parent: THREE.Object3D, geo: THREE.BufferGeometry, o: SkinOpts): THREE.Object3D[] {
  const made: THREE.Object3D[] = [];
  const holoCat = o.holoCat ?? 'holo';
  const mk = (g: THREE.BufferGeometry, m: THREE.Material) => {
    if (o.matrices) {
      const im = new THREE.InstancedMesh(g, m, o.matrices.length);
      o.matrices.forEach((mat, i) => im.setMatrixAt(i, mat));
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      return im;
    }
    return new THREE.Mesh(g, m);
  };
  if (o.real) {
    const mesh = mk(geo, o.real);
    mesh.castShadow = o.cast ?? true; mesh.receiveShadow = o.receive ?? true;
    mesh.userData.part = o.part;
    reg(o.realCat ?? 'real', mesh); parent.add(mesh); made.push(mesh);
    if (o.pick !== false) pickables.push(mesh);
  }
  if (o.fill !== false) {
    const skin = o.fillEdge === undefined;
    const mat = holoFill(o.part, holoCat, { edge: skin ? settings.wireDensity : o.fillEdge, skin, tint: o.tint });
    const fill = mk(toBary(geo, o.hideDiagonals ?? true), mat);
    fill.userData.part = o.part; fill.renderOrder = 2;
    reg(holoCat, fill, true); parent.add(fill); made.push(fill);
    if (!o.real && o.pick !== false) pickables.push(fill);
  }
  if (o.lines) {
    const lg = new LineSegmentsGeometry();
    if (o.lines === 'edges') lg.fromEdgesGeometry(new THREE.EdgesGeometry(geo, o.edgeAngle ?? 25));
    else lg.setPositions(o.lines);
    if (!o.matrices) {
      const l = new LineSegments2(lg, holoLine(o.part, holoCat, o.tier ?? 'core', o.lineColor ?? undefined));
      l.userData.part = o.part; l.renderOrder = 3; l.frustumCulled = false;
      reg(holoCat, l, true); parent.add(l); made.push(l);
    }
  }
  return made;
}

/** Plain line overlay (no fill / real mesh). */
export function addLines(parent: THREE.Object3D, positions: Float32Array, part: string, cat: string, tier: Tier = 'core', color?: string) {
  const lg = new LineSegmentsGeometry(); lg.setPositions(positions);
  const l = new LineSegments2(lg, holoLine(part, cat, tier, color));
  l.userData.part = part; l.renderOrder = 3; l.frustumCulled = false;
  reg(cat, l, true); parent.add(l); return l;
}
