// cloud.vert — instanced camera-facing cloud puffs. Per-instance: offset (world), scale, seed.
// Clouds scroll along -Z (aircraft moves +Z) and wrap inside a 700 m box so the sea of clouds is endless.
attribute vec4 aData;       // xyz = world offset, w = scale
attribute vec2 aSeed;       // x = random seed, y = height tint (0 low / 1 high pink layer)
uniform float uTime;
uniform float uSpeed;
uniform vec3 uCamPos;
varying vec2 vUv;
varying vec2 vSeed;
varying float vDepth;
void main() {
  vUv = uv; vSeed = aSeed;
  vec3 c = aData.xyz;
  float span = 700.0;
  c.z = mod(c.z - uTime * uSpeed + span * 0.5, span) - span * 0.5 + uCamPos.z;   // wrap around the camera
  c.x += uCamPos.x * 0.0;
  vec4 mv = viewMatrix * vec4(c, 1.0);
  mv.xy += position.xy * aData.w;                // billboard expansion in view space
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
