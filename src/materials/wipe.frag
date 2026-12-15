// wipe.frag — the glowing scan plane that sweeps along the fuselage axis during a mode morph.
varying vec2 vUv;
uniform float uTime;
uniform vec3 uColor;
void main() {
  vec2 c = vUv - 0.5;
  float ring = smoothstep(0.5, 0.25, length(c * vec2(1.0, 1.7)));
  float grid = max(step(0.96, fract(vUv.x * 28.0)), step(0.96, fract(vUv.y * 16.0 - uTime * 0.6)));
  float a = ring * (0.10 + grid * 0.5);
  gl_FragColor = vec4(uColor * (1.0 + grid), a);
}
