// Material factories for the holographic look (barycentric fill shader + thick Line2 materials)
// and the heat shader. Materials are cached per (part, category) so clipping planes / highlights
// never leak between categories.
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { U, settings } from '../core/look';
import holoVert from './holoWire.vert?raw';
import holoFrag from './holoWire.frag?raw';
import heatVert from './heat.vert?raw';
import heatFrag from './heat.frag?raw';

export type Tier = 'core' | 'glow' | 'deep';
export const fillMats: THREE.ShaderMaterial[] = [];
export const lineMats: LineMaterial[] = [];
const fillCache = new Map<string, THREE.ShaderMaterial>();
const lineCache = new Map<string, LineMaterial>();

export interface FillOpts { edge?: number; skin?: boolean; tint?: string; tintMix?: number }

/** Barycentric fill/edge material (additive, no depth write). */
export function holoFill(part: string, cat: string, o: FillOpts = {}): THREE.ShaderMaterial {
  const key = `${part}|${cat}|${o.edge}|${o.skin}|${o.tint}`;
  const hit = fillCache.get(key); if (hit) return hit;
  const m = new THREE.ShaderMaterial({
    vertexShader: holoVert, fragmentShader: holoFrag,
    uniforms: {
      uTime: U.uTime, uCore: U.uCore, uGlowC: U.uGlowC, uDeep: U.uDeep, uGlow: U.uGlow, uFill: U.uFill, uScan: U.uScan,
      uLineW: U.uLineW, uFade: U.uFade,
      uEdge: { value: o.edge ?? 1 }, uHi: { value: 0 },
      uTint: { value: new THREE.Color(o.tint ?? '#ffffff') }, uTintMix: { value: o.tintMix ?? (o.tint ? 1 : 0) },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, clipping: true,
  });
  m.userData = { part, cat, skin: !!o.skin };
  fillCache.set(key, m); fillMats.push(m);
  return m;
}

/** Thick anti-aliased line material (Line2 / LineSegments2). */
export function holoLine(part: string, cat: string, tier: Tier = 'core', color?: string): LineMaterial {
  const key = `${part}|${cat}|${tier}|${color}`;
  const hit = lineCache.get(key); if (hit) return hit;
  const m = new LineMaterial({
    color: 0xffffff, linewidth: settings.lineWidth, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, worldUnits: false, alphaToCoverage: false,
  });
  m.userData = { part, cat, tier, color, hi: 0 };
  lineCache.set(key, m); lineMats.push(m);
  applyLineColor(m);
  return m;
}

const _c = new THREE.Color();
export function applyLineColor(m: LineMaterial) {
  const d = m.userData;
  if (d.color) _c.set(d.color); else _c.copy(d.tier === 'core' ? U.uCore.value : d.tier === 'glow' ? U.uGlowC.value : U.uDeep.value.clone().lerp(U.uGlowC.value, 0.55));
  const k = (d.tier === 'deep' ? 1.0 : 1.5) * settings.glow;
  _c.multiplyScalar(k);
  if (d.hi > 0) _c.lerp(new THREE.Color(1.6, 1.4, 0.9), d.hi);
  m.color.copy(_c);
  m.opacity = d.tier === 'deep' ? 0.75 : 1;
}

/** Refresh every material after a HUD change. */
export function refreshLook() {
  for (const m of lineMats) { m.linewidth = settings.lineWidth * (m.userData.tier === 'deep' ? 0.7 : 1); applyLineColor(m); }
  for (const m of fillMats) if (m.userData.skin) m.uniforms.uEdge.value = settings.wireDensity;
  U.uGlow.value = settings.glow;
  U.uLineW.value = 1.2 + settings.lineWidth * 0.3;
}

export function setPartHighlight(part: string | null) {
  for (const m of fillMats) m.uniforms.uHi.value = part && m.userData.part === part ? 0.55 : 0;
  for (const m of lineMats) { m.userData.hi = part && m.userData.part === part ? 0.75 : 0; applyLineColor(m); }
}

export function setLineResolution(w: number, h: number) { for (const m of lineMats) m.resolution.set(w, h); }

/** Per-frame animation: time, subtle flicker on the line opacity. */
export function tickLook(t: number) {
  U.uTime.value = t;
  const f = settings.flicker ? 0.93 + 0.07 * Math.sin(t * 31.0) * Math.sin(t * 7.3) : 1;
  for (const m of lineMats) m.opacity = (m.userData.tier === 'deep' ? 0.75 : 1) * f;
}

export const heatUniforms = { uTime: U.uTime, uIntensity: { value: 1.6 } };
export function heatMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: heatVert, fragmentShader: heatFrag, uniforms: heatUniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, clipping: true,
  });
}
