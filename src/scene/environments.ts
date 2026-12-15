// Environment manager: hangar / studio-black / sky. Owns lights, IBL (PMREM) and background per environment.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildHangar } from './hangar';
import { Dashboard } from './dashboard';
import { SkyScene } from './skyScene';
import { DIM } from './dims';
import { QualityCfg } from '../core/look';

export type EnvName = 'hangar' | 'studio' | 'sky';

export class Environments {
  hangar = buildHangar();
  dashboards = new Dashboard();
  dashGroup = this.dashboards.build();
  studio = new THREE.Group();
  sky: SkyScene;
  sun = new THREE.DirectionalLight(0xffffff, 2);
  hemi = new THREE.HemisphereLight(0x8899bb, 0x080a10, 0.2);
  private pmrem: THREE.PMREMGenerator;
  private iblHangar!: THREE.Texture; private iblStudio!: THREE.Texture; private iblSky: THREE.Texture | null = null;
  current: EnvName = 'hangar';

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, q: QualityCfg) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sky = new SkyScene(q.clouds);
    scene.add(this.hangar, this.dashGroup, this.sky.group, this.studio, this.sun, this.sun.target, this.hemi);
    // studio: glossy black floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshStandardMaterial({ color: 0x030507, metalness: 0.9, roughness: 0.22 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = DIM.groundY - 0.35; floor.receiveShadow = true; this.studio.add(floor);
    this.studio.userData.env = 'studio';

    // shadow setup (VSM soft shadows)
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 6; this.sun.shadow.blurSamples = 16;
    this.setShadowSize(q.shadow);

    this.iblHangar = this.pmrem.fromScene(this.makeHangarEnvScene(), 0.02).texture;
    const room = new RoomEnvironment(); this.iblStudio = this.pmrem.fromScene(room, 0.04).texture; room.dispose();
    this.sky.setTimeOfDay(17.7);
  }

  setShadowSize(n: number) {
    this.sun.shadow.mapSize.set(n, n);
    this.sun.shadow.map?.dispose(); (this.sun.shadow as any).map = null;
  }

  private makeHangarEnvScene(): THREE.Scene {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(90, 34, 90), new THREE.MeshBasicMaterial({ color: 0x07090d, side: THREE.BackSide })));
    const strip = (w: number, d: number, x: number, z: number, c: number, k: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, 15, z); s.add(m); };
    strip(26, 0.5, 0, -9, 0xffffff, 14); strip(26, 0.5, 0, 9, 0xffffff, 14); strip(0.5, 18, -13, 0, 0xffffff, 10); strip(0.5, 18, 13, 0, 0x7fe9ff, 10);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3a).multiplyScalar(0.35), side: THREE.DoubleSide })); glow.position.set(0, 4, -44); s.add(glow);
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(24, 13), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1e90ff).multiplyScalar(2.2) })); dash.position.set(0, 8, 44); dash.rotation.y = Math.PI; s.add(dash);
    return s;
  }

  /** Re-bake the sky IBL after a time-of-day change. */
  rebakeSky() {
    const s = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), (this.sky.dome.material as THREE.ShaderMaterial).clone());
    m.material.side = THREE.BackSide; s.add(m);
    const old = this.iblSky; this.iblSky = this.pmrem.fromScene(s, 0.02).texture; old?.dispose();
    if (this.current === 'sky') this.scene.environment = this.iblSky;
  }

  set(env: EnvName) {
    this.current = env;
    this.hangar.visible = this.dashGroup.visible = env === 'hangar';
    this.studio.visible = env === 'studio';
    this.sky.group.visible = env === 'sky';
    const sc = this.scene;
    if (env === 'hangar') {
      sc.background = new THREE.Color(0x02050a); sc.fog = new THREE.FogExp2(0x02050a, 0.0045);
      sc.environment = this.iblHangar; sc.environmentIntensity = 0.9;
      this.sun.color.set(0xcfe0ff); this.sun.intensity = 1.8; this.sun.position.set(14, 32, 16); this.hemi.intensity = 0.25;
    } else if (env === 'studio') {
      sc.background = new THREE.Color(0x000000); sc.fog = null; sc.environment = this.iblStudio; sc.environmentIntensity = 0.55;
      this.sun.color.set(0xffffff); this.sun.intensity = 1.4; this.sun.position.set(20, 30, 24); this.hemi.intensity = 0.1;
    } else {
      sc.background = null; sc.fog = null; if (!this.iblSky) this.rebakeSky(); sc.environment = this.iblSky; sc.environmentIntensity = 1.0;
      this.applySun();
    }
    this.sun.target.position.set(0, -1, 0);
  }

  applySun() {
    if (this.current !== 'sky') return;
    const d = this.sky.sunDir;
    this.sun.position.copy(d).multiplyScalar(90);
    const dusk = 1 - THREE.MathUtils.smoothstep(Math.abs(d.y), 0, 0.45);
    this.sun.color.set(0xffffff).lerp(new THREE.Color(0xff9a55), dusk);
    this.sun.intensity = 3.2 * THREE.MathUtils.smoothstep(d.y, -0.08, 0.15) + 0.15;
    this.hemi.intensity = 0.35;
  }

  update(t: number, camera: THREE.Camera, dt: number, pxScale: number) {
    if (this.current === 'hangar') this.dashboards.update(t);
    if (this.current === 'sky') this.sky.update(t, dt, camera, [new THREE.Vector3(DIM.engineX, DIM.engineY, DIM.engineZ - 3.3), new THREE.Vector3(-DIM.engineX, DIM.engineY, DIM.engineZ - 3.3)], pxScale);
  }
  setQuality(q: QualityCfg) { this.setShadowSize(q.shadow); this.sky.setCloudCount(q.clouds); }
}
