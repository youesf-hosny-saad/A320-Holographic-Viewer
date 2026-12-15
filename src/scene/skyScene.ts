// Cinematic sunset environment: gradient sky dome with stars, layered-sprite volumetric clouds,
// contrail particle trails from both engines, a distant high-altitude trail, and a lens flare.
import * as THREE from 'three';
import { Lensflare, LensflareElement } from 'three/examples/jsm/objects/Lensflare.js';
import skyV from '../materials/sky.vert?raw';
import skyF from '../materials/sky.frag?raw';
import cloudV from '../materials/cloud.vert?raw';
import cloudF from '../materials/cloud.frag?raw';
import partV from '../materials/particles.vert?raw';
import partF from '../materials/particles.frag?raw';
import { DIM } from './dims';

export class SkyScene {
  group = new THREE.Group();
  dome: THREE.Mesh;
  clouds!: THREE.Mesh;
  contrail: THREE.Points;
  flare: Lensflare;
  sunDir = new THREE.Vector3(0.6, 0.12, -0.8).normalize();
  private skyU = { uSunDir: { value: this.sunDir }, uTime: { value: 0 } };
  private cloudU = {
    uTime: { value: 0 }, uSpeed: { value: 38 }, uCamPos: { value: new THREE.Vector3() }, uSunView: { value: new THREE.Vector2(0.7, 0.2) },
    uSunCol: { value: new THREE.Color('#ffb56b') }, uShadowCol: { value: new THREE.Color('#8f7aa8') }, uDay: { value: 0.5 },
  };
  private trail = { n: 1400, pos: new Float32Array(1400 * 3), age: new Float32Array(1400).fill(99), size: new Float32Array(1400), alpha: new Float32Array(1400), head: 0, acc: 0 };

  constructor(cloudCount: number) {
    this.group.name = 'sky'; this.group.userData.env = 'sky';
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), new THREE.ShaderMaterial({ vertexShader: skyV, fragmentShader: skyF, uniforms: this.skyU, side: THREE.BackSide, depthWrite: false }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -100; this.group.add(this.dome);
    this.buildClouds(cloudCount);

    const t = this.trail; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(t.size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(t.alpha, 1));
    this.contrail = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: partV, fragmentShader: partF, transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 900 }, uColor: { value: new THREE.Color('#ffe9ef') }, uOpacity: { value: 0.55 } } }));
    this.contrail.frustumCulled = false; this.group.add(this.contrail);

    // far high-altitude straight contrail (as in the reference frame)
    const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9e6'), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    far.position.set(300, 480, -800); far.rotation.set(0.0, 0.3, 0.32); this.group.add(far);

    // lens flare
    this.flare = new Lensflare();
    const tex = (draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')!); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; };
    const glow = tex((g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,180,1)'); r.addColorStop(0.2, 'rgba(255,170,90,0.5)'); r.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    const ringT = tex((g) => { g.strokeStyle = 'rgba(255,190,140,0.7)'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); });
    const hex = tex((g) => { g.fillStyle = 'rgba(255,160,200,0.35)'; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); } g.closePath(); g.fill(); });
    this.flare.addElement(new LensflareElement(glow, 520, 0, new THREE.Color(1, 0.8, 0.55)));
    this.flare.addElement(new LensflareElement(ringT, 120, 0.35));
    this.flare.addElement(new LensflareElement(hex, 60, 0.55)); this.flare.addElement(new LensflareElement(hex, 90, 0.75, new THREE.Color(0.8, 0.6, 1)));
    this.group.add(this.flare);
  }

  private buildClouds(count: number) {
    if (this.clouds) { this.group.remove(this.clouds); this.clouds.geometry.dispose(); }
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    const data = new Float32Array(count * 4), seed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const high = i < count * 0.1;                                 // 10 % thin pink streaks at altitude
      const x = (Math.random() - 0.5) * 2400, z = (Math.random() - 0.5) * 700;
      const y = high ? 120 + Math.random() * 260 : -75 + Math.random() * 40 - Math.abs(x) * 0.012;
      const s = high ? 420 + Math.random() * 520 : 140 + Math.random() * 260;
      data.set([x, y, z, s], i * 4); seed.set([Math.random() * 40, high ? 1 : 0], i * 2);
    }
    g.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 2));
    g.instanceCount = count;
    const m = new THREE.ShaderMaterial({ vertexShader: cloudV, fragmentShader: cloudF, uniforms: this.cloudU, transparent: true, depthWrite: false });
    this.clouds = new THREE.Mesh(g, m); this.clouds.frustumCulled = false; this.clouds.renderOrder = -50;
    this.group.add(this.clouds);
  }
  setCloudCount(n: number) { this.buildClouds(n); }

  setTimeOfDay(hours: number) {
    const elev = Math.sin(((hours - 6) / 12) * Math.PI) * 70 * Math.PI / 180;
    const az = THREE.MathUtils.degToRad(210 + (hours - 12) * 4);
    this.sunDir.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)).normalize();
    const day = THREE.MathUtils.smoothstep(this.sunDir.y, -0.12, 0.35);
    const dusk = 1 - THREE.MathUtils.smoothstep(Math.abs(this.sunDir.y), 0.0, 0.45);
    this.cloudU.uDay.value = day;
    this.cloudU.uSunCol.value.set('#ffffff').lerp(new THREE.Color('#ff9b5e'), dusk);
    this.cloudU.uShadowCol.value.set('#9fb3d6').lerp(new THREE.Color('#8a74a6'), dusk);
    this.flare.position.copy(this.sunDir).multiplyScalar(900);
    this.flare.visible = this.sunDir.y > -0.05;
  }

  /** Per-frame update. engines: world positions of both exhausts. */
  update(t: number, dt: number, camera: THREE.Camera, engines: THREE.Vector3[], pxScale: number, speedMul = 1) {
    this.skyU.uTime.value = t; this.cloudU.uTime.value = t; this.cloudU.uSpeed.value = 38 * speedMul;
    const v = this.sunDir.clone().transformDirection(camera.matrixWorldInverse);
    this.cloudU.uSunView.value.set(v.x, v.y).normalize().multiplyScalar(1.0);
    // contrail: emit from both engines, drift backwards (-Z), grow and fade
    const T = this.trail; T.acc += dt * 90;
    while (T.acc >= 1) {
      T.acc -= 1;
      for (const e of engines) { const i = T.head; T.head = (T.head + 1) % T.n; T.pos.set([e.x + (Math.random() - 0.5) * 0.15, e.y, e.z], i * 3); T.age[i] = 0; }
    }
    const speed = 38 * speedMul;
    for (let i = 0; i < T.n; i++) {
      if (T.age[i] > 20) { T.alpha[i] = 0; continue; }
      T.age[i] += dt; const a = T.age[i];
      T.pos[i * 3 + 2] -= speed * dt; T.pos[i * 3 + 1] += dt * 0.12 * Math.min(a, 6); T.pos[i * 3] += (Math.sin(i * 12.9) * 0.2) * dt * Math.min(a, 8);
      T.size[i] = 0.7 + a * 0.55; T.alpha[i] = Math.min(1, a * 3) * Math.max(0, 1 - a / 20) * 0.75;
    }
    const g = this.contrail.geometry;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.aSize as THREE.BufferAttribute).needsUpdate = true; (g.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.contrail.material as THREE.ShaderMaterial).uniforms.uScale.value = pxScale;
  }
  get skyUniforms() { return this.skyU; }
}
export const ENGINE_EXHAUST_LOCAL = new THREE.Vector3(0, 0, -3.3);
export const engineExhaustWorld = (): THREE.Vector3[] => [1, -1].map((s) => new THREE.Vector3(s * DIM.engineX, DIM.engineY, DIM.engineZ - 3.3));
