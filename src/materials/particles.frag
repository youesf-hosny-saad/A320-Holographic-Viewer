// particles.frag — soft round sprite; colour supplied by uniform (cyan dust / pinkish-white contrail).
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  a *= a;
  gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
}
