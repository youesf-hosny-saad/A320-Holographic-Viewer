// Post chain:  Render → GTAO → SelectiveBloom(add) → DOF(Bokeh) → CA/MotionBlur/Grain/Vignette → OutputPass(ACES + sRGB)
// Selective bloom: a second composer renders only objects on BLOOM_LAYER, blurs them with UnrealBloomPass,
// and the result is added on top of the beauty image.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { BloomMixShader, FxShader } from './fx';
import { BLOOM_LAYER } from '../core/registry';
import { QualityCfg, settings } from '../core/look';

export interface PassFlags { selective: boolean; gtao: boolean; dof: boolean; motion: number; bloomStrength: number }

export class Pipeline {
  composer: EffectComposer; bloomComposer: EffectComposer;
  renderPass: RenderPass; bloomRender: RenderPass; bloomPass: UnrealBloomPass; gtao: GTAOPass; mix: ShaderPass; bokeh: BokehPass; fx: ShaderPass; out: OutputPass;
  flags: PassFlags = { selective: true, gtao: false, dof: false, motion: 0, bloomStrength: 1 };
  hideForDepth: THREE.Object3D[] = [];
  private q!: QualityCfg; private w = 1; private h = 1;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, q: QualityCfg) {
    const rt = (s: number) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: s });
    this.bloomComposer = new EffectComposer(renderer, rt(0)); this.bloomComposer.renderToScreen = false;
    this.bloomRender = new RenderPass(scene, camera); this.bloomRender.clearColor = new THREE.Color(0, 0, 0); this.bloomRender.clearAlpha = 0;
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.1, 0.65, 0.0);
    this.bloomComposer.addPass(this.bloomRender); this.bloomComposer.addPass(this.bloomPass);

    this.composer = new EffectComposer(renderer, rt(q.msaa));
    this.renderPass = new RenderPass(scene, camera);
    this.gtao = new GTAOPass(scene, camera, 1, 1);
    this.gtao.output = GTAOPass.OUTPUT.Default; this.gtao.blendIntensity = 1.0; this.gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 12 });
    this.mix = new ShaderPass(BloomMixShader);
    this.bokeh = new BokehPass(scene, camera, { focus: 40, aperture: 0.00012, maxblur: 0.012 });
    // the Bokeh depth pre-pass uses an override material: hide billboards/particles so they don't write square depth
    const render = this.bokeh.render.bind(this.bokeh);
    this.bokeh.render = (...a: any[]) => { const prev = this.hideForDepth.map((o) => o.visible); this.hideForDepth.forEach((o) => (o.visible = false)); (render as any)(...a); this.hideForDepth.forEach((o, i) => (o.visible = prev[i])); };
    this.fx = new ShaderPass(FxShader);
    this.out = new OutputPass();
    for (const p of [this.renderPass, this.gtao, this.mix, this.bokeh, this.fx, this.out]) this.composer.addPass(p);
    this.setQuality(q);
  }

  setQuality(q: QualityCfg) { this.q = q; this.setSize(this.w, this.h, q.pixelRatio); }

  setSize(w: number, h: number, pr = this.q.pixelRatio) {
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h);
    this.bloomComposer.setPixelRatio(pr * this.q.bloomScale); this.bloomComposer.setSize(w, h);
    this.fx.uniforms.uRes.value.set(w * pr, h * pr);
  }

  render(dt: number, t: number) {
    const f = this.flags, cam = this.camera, sc = this.scene;
    this.gtao.enabled = f.gtao && this.q.gtao;
    this.bokeh.enabled = f.dof && this.q.dof;
    this.fx.uniforms.uTime.value = t % 100; this.fx.uniforms.uMotion.value = f.motion;
    // --- bloom buffer
    const bg = sc.background, fog = sc.fog;
    if (f.selective) { cam.layers.set(BLOOM_LAYER); sc.background = null; sc.fog = null; this.bloomPass.threshold = 0.9; this.bloomPass.strength = 0.8 * settings.bloom; }
    else { this.bloomPass.threshold = 0.9; this.bloomPass.strength = 0.5 * settings.bloom; }
    this.bloomRender.clearAlpha = 0;
    this.bloomComposer.render(dt);
    cam.layers.set(0); sc.background = bg; sc.fog = fog;
    this.mix.uniforms.tBloom.value = this.bloomComposer.renderTarget2.texture; this.mix.uniforms.uStrength.value = f.bloomStrength;
    this.composer.render(dt);
  }
}
