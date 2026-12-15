// Render-mode manager. Each mode = a set of categories to show. Switching animates a scan-plane wipe along the
// fuselage axis (tail → nose): incoming categories are revealed behind the plane, outgoing ones are clipped
// ahead of it using per-material clipping planes (no shader recompiles: every material owns exactly one plane).
import * as THREE from 'three';
import { cats } from './registry';
import wipeV from '../materials/wipe.vert?raw';
import wipeF from '../materials/wipe.frag?raw';
import { U } from './look';

export type ModeId = 1 | 2 | 3 | 4 | 5;
export const MODE_NAMES: Record<ModeId, string> = { 1: 'Photoreal', 2: 'Holo Wire', 3: 'X-Ray', 4: 'Cabin Tunnel', 5: 'Cinematic' };
export const DEFAULT_ENV: Record<ModeId, 'hangar' | 'studio' | 'sky'> = { 1: 'hangar', 2: 'hangar', 3: 'hangar', 4: 'studio', 5: 'sky' };

export function catsFor(mode: ModeId, heat: boolean): Set<string> {
  switch (mode) {
    case 1: return new Set(['real']);
    case 2: return new Set(['holo', 'coreWire', 'cables', 'holoGrid', ...(heat ? ['coreHeat'] : [])]);
    case 3: return new Set(['holo', 'coreSolid', 'coreHeat', 'cables', 'holoGrid']);
    case 4: return new Set(['holo', 'cabin']);
    case 5: return new Set(['real']);
  }
}

const KEEP = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e6);   // clips nothing
const IN = new THREE.Plane(), OUT = new THREE.Plane();

export class ModeManager {
  mode: ModeId = 1; heat = false;
  private active = new Set<string>();
  private wipe: THREE.Mesh; private t = 1; private incoming: string[] = []; private outgoing: string[] = [];
  readonly duration = 1.6;
  onChange?: () => void;

  constructor(scene: THREE.Scene) {
    this.wipe = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), new THREE.ShaderMaterial({
      vertexShader: wipeV, fragmentShader: wipeF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uColor: { value: new THREE.Color('#00e5ff') } },
    }));
    this.wipe.visible = false; this.wipe.position.y = -0.5; this.wipe.renderOrder = 10; this.wipe.layers.enable(1); scene.add(this.wipe);
  }

  /** Give every registered material the shared inactive clipping plane (call after (re)building the scene). */
  initClipping() {
    for (const list of cats.values()) for (const o of list) this.setPlane(o, KEEP);
  }
  private setPlane(o: THREE.Object3D, p: THREE.Plane) {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach((mm) => { mm.clippingPlanes = [p]; });
  }

  /** Apply the mode immediately (no animation) – used at startup. */
  snap(mode: ModeId, heat = this.heat) {
    this.mode = mode; this.heat = heat; this.finish(); this.active = catsFor(mode, heat);
    for (const [c, list] of cats) if (c !== 'env') for (const o of list) { o.visible = this.active.has(c); this.setPlane(o, KEEP); }
  }

  go(mode: ModeId, heat = this.heat) {
    if (this.t < 1) this.finish();
    const next = catsFor(mode, heat);
    this.mode = mode; this.heat = heat;
    this.incoming = [...next].filter((c) => !this.active.has(c));
    this.outgoing = [...this.active].filter((c) => !next.has(c));
    this.active = next;
    if (!this.incoming.length && !this.outgoing.length) return;
    for (const c of this.incoming) for (const o of cats.get(c) ?? []) { o.visible = true; this.setPlane(o, IN); }
    for (const c of this.outgoing) for (const o of cats.get(c) ?? []) this.setPlane(o, OUT);
    this.t = 0; this.wipe.visible = true; this.update(0);
  }

  private finish() {
    for (const c of this.outgoing) for (const o of cats.get(c) ?? []) { o.visible = false; this.setPlane(o, KEEP); }
    for (const c of this.incoming) for (const o of cats.get(c) ?? []) this.setPlane(o, KEEP);
    this.incoming = []; this.outgoing = []; this.t = 1; this.wipe.visible = false;
  }

  get busy() { return this.t < 1; }

  update(dt: number) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / this.duration);
    const e = this.t * this.t * (3 - 2 * this.t);
    const w = THREE.MathUtils.lerp(-21, 21, e);
    IN.set(new THREE.Vector3(0, 0, -1), w);      // keep z <= w  (already swept)
    OUT.set(new THREE.Vector3(0, 0, 1), -w);     // keep z >= w  (not yet swept)
    this.wipe.position.z = w;
    if (this.t >= 1) { this.finish(); this.onChange?.(); }
  }
}
