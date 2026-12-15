// Preset camera fly-throughs: each path is a pair of CatmullRomCurve3 curves (position + look-at target).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface PathDef { pos: THREE.Vector3[]; look: THREE.Vector3[]; duration: number; fov: number; loop?: boolean }

const cabinPos: THREE.Vector3[] = [], cabinLook: THREE.Vector3[] = [];
for (let i = 0; i <= 10; i++) { const z = 15.4 - i * 2.35; cabinPos.push(V(0.06 * Math.sin(i * 1.3), 0.28 + 0.03 * Math.sin(i * 2.1), z)); cabinLook.push(V(0, 0.22, z - 7)); }
const orbit: THREE.Vector3[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; orbit.push(V(Math.sin(a) * 38, 11 + Math.sin(a * 2) * 3, Math.cos(a) * 38)); }

export const PATHS: Record<string, PathDef> = {
  engine: {
    pos: [V(18, 3, 17), V(11, 0, 12), V(7.6, -1.5, 8.4), V(6.4, -2.3, 6.4), V(3.9, -2.0, 6.0), V(2.0, -1.4, 8.5), V(9, -0.5, 9)],
    look: [V(5, -1, 2), V(5.75, -2.4, 3), V(5.75, -2.55, 3.2), V(5.75, -2.55, 2.8), V(5.75, -2.55, 1.5), V(5.75, -2.4, 0.5), V(5.75, -2.5, 2)], duration: 18, fov: 45,
  },
  wing: {
    pos: [V(2, 3.2, 7), V(6, 2.2, 3.5), V(11, 1.6, -0.5), V(16, 1.2, -3.5), V(21, 3, -6), V(23, 4.5, -3)],
    look: [V(3, -1, 0), V(9, -0.8, -2), V(14, -0.4, -3.5), V(17.5, 1.2, -4.5), V(17.6, 0.8, -4.6), V(15, 0, -3)], duration: 16, fov: 50,
  },
  cabin: { pos: cabinPos, look: cabinLook, duration: 24, fov: 78 },
  orbit: { pos: orbit, look: orbit.map(() => V(0, -1, 0)), duration: 36, fov: 40, loop: true },
};

export class CameraPaths {
  active: string | null = null; private t = 0;
  private curves = new Map<string, { p: THREE.CatmullRomCurve3; l: THREE.CatmullRomCurve3 }>();
  constructor(private camera: THREE.PerspectiveCamera, private controls: OrbitControls) {
    for (const [k, d] of Object.entries(PATHS)) this.curves.set(k, { p: new THREE.CatmullRomCurve3(d.pos, !!d.loop, 'centripetal'), l: new THREE.CatmullRomCurve3(d.look, !!d.loop, 'centripetal') });
  }
  play(name: string) { this.active = name; this.t = 0; this.controls.enabled = false; this.camera.fov = PATHS[name].fov; this.camera.updateProjectionMatrix(); }
  stop() { if (!this.active) return; this.active = null; this.controls.enabled = true; }
  update(dt: number) {
    if (!this.active) return;
    const d = PATHS[this.active], c = this.curves.get(this.active)!;
    this.t += dt / d.duration;
    if (this.t >= 1) { if (d.loop) this.t -= 1; else { this.t = 1; } }
    const u = d.loop ? this.t : THREE.MathUtils.smootherstep(this.t, 0, 1);
    this.camera.position.copy(c.p.getPointAt(u)); const look = c.l.getPointAt(u); this.camera.lookAt(look); this.controls.target.copy(look);
    if (this.t >= 1 && !d.loop) { this.stop(); }
  }
}
