// Custom full-screen shaders: selective-bloom composite and the final FX pass
// (light chromatic aberration, radial motion blur, film grain, vignette).
import * as THREE from 'three';

/** Adds the bloom texture (rendered from the bloom layer only) onto the beauty pass. */
export const BloomMixShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, tBloom: { value: null as THREE.Texture | null }, uStrength: { value: 1.0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    // Additive composite of the selective bloom buffer: only glowing (layer-1) objects contribute.
    uniform sampler2D tDiffuse; uniform sampler2D tBloom; uniform float uStrength; varying vec2 vUv;
    void main(){ vec4 base = texture2D(tDiffuse, vUv); vec3 bloom = texture2D(tBloom, vUv).rgb; bloom = 1.0 - exp(-bloom * 0.6); /* soft-clip HDR overdraw so stacked additive wires cannot blow out */ gl_FragColor = vec4(base.rgb + bloom * uStrength * 0.3, base.a); }`,
};

export const FxShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uCA: { value: 0.0012 }, uGrain: { value: 0.022 },
    uVignette: { value: 0.45 }, uMotion: { value: 0.0 }, uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    // Final-grade shader, runs in linear HDR before OutputPass (tone mapping + sRGB).
    uniform sampler2D tDiffuse; uniform float uTime, uCA, uGrain, uVignette, uMotion; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      // radial "speed" motion blur: 7 taps toward the image centre, strongest at the edges
      vec3 col = vec3(0.0);
      float blur = uMotion * r2 * 0.35;
      for (int i = 0; i < 7; i++) {
        float k = float(i) / 6.0;
        vec2 uv = vUv - c * blur * k;
        // chromatic aberration: split R/B radially (light – grows with distance from centre)
        vec2 off = c * uCA * (1.0 + r2 * 6.0);
        col += vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
      }
      col /= 7.0;
      col *= 1.0 - uVignette * smoothstep(0.15, 0.85, r2 * 2.2);                      // vignette
      col += (hash(vUv * uRes) - 0.5) * uGrain * (0.4 + 0.6 * (1.0 - clamp(dot(col, vec3(0.333)), 0.0, 1.0))); // film grain (stronger in shadows)
      gl_FragColor = vec4(col, 1.0);
    }`,
};
