// particles.vert — shared point-sprite vertex shader for cabin dust and the contrail.
attribute float aSize;
attribute float aAlpha;
uniform float uScale;      // pixel scale (renderer height)
varying float vAlpha;
void main() {
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}
