// ---------------------------------------------------------------------------------------------
// heat.frag — emissive red/orange gradient with noise-animated turbulence for the engine core.
//  * Temperature rises toward the turbine/exhaust end (negative Z in engine space).
//  * 3-octave value-noise (time-scrolled along the axis) creates flowing hot pockets.
//  * Fresnel makes the shell look volumetric; output is additive (bloom picks it up).
// ---------------------------------------------------------------------------------------------
#include <clipping_planes_pars_fragment>
uniform float uTime;
uniform float uIntensity;
varying vec3 vObj;
varying vec3 vNormalV;
varying vec3 vViewPos;

float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a * noise(p); p *= 2.03; a *= .5; } return s; }

void main() {
  #include <clipping_planes_fragment>
  float along = clamp((0.6 - vObj.z) / 3.6, 0.0, 1.0);                   // 0 at compressor, 1 at exhaust
  float n = fbm(vec3(vObj.xy * 5.0, vObj.z * 3.0 + uTime * 1.6));
  float heat = clamp(along * 1.15 + (n - 0.5) * 0.9, 0.0, 1.0);
  vec3 cold = vec3(0.45, 0.02, 0.02);
  vec3 mid  = vec3(1.0, 0.18, 0.04);
  vec3 hot  = vec3(1.0, 0.72, 0.18);
  vec3 col = mix(cold, mid, smoothstep(0.0, 0.55, heat));
  col = mix(col, hot, smoothstep(0.55, 1.0, heat));
  float fres = pow(1.0 - abs(dot(normalize(vNormalV), normalize(-vViewPos))), 1.6);
  float pulse = 0.9 + 0.1 * sin(uTime * 6.0 + vObj.z * 4.0);
  col *= (0.55 + 0.9 * fres + 0.5 * n) * pulse * uIntensity;
  gl_FragColor = vec4(col, clamp(0.35 + fres * 0.6 + heat * 0.3, 0.0, 1.0));
}
