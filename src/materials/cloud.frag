// ---------------------------------------------------------------------------------------------
// cloud.frag — layered-sprite volumetric cloud. Each puff is a billboard whose density comes from
// 5-octave fbm; lighting is faked by marching 3 steps toward the sun in screen space (uSunView),
// giving a bright pink/orange sun-facing side and lavender shadowed side (cheap Mie-like scattering).
// ---------------------------------------------------------------------------------------------
precision highp float;
uniform float uTime;
uniform vec2  uSunView;      // sun direction in view space (xy)
uniform vec3  uSunCol;       // warm light colour
uniform vec3  uShadowCol;    // lavender ambient colour
uniform float uDay;
varying vec2 vUv;
varying vec2 vSeed;
varying float vDepth;

float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.07 + 11.3; a *= .5; } return s; }

float density(vec2 uv, vec2 seed){
  vec2 c = uv * 2.0 - 1.0;
  float r = length(c * vec2(1.0, 1.25));
  float base = smoothstep(1.0, 0.15, r);
  float n = fbm(c * 2.2 + seed * 17.0 + vec2(uTime * 0.01, 0.0));
  return clamp(base * (0.35 + 1.15 * n) - 0.18 * (1.0 - base), 0.0, 1.0);
}

void main() {
  float d0 = density(vUv, vec2(vSeed.x));
  if (d0 < 0.01) discard;
  // march toward the sun in uv space: accumulated density = optical depth
  float tau = 0.0;
  for (int i = 1; i <= 3; i++) tau += density(vUv + uSunView * 0.09 * float(i), vec2(vSeed.x));
  float light = exp(-tau * 0.9);
  float high = vSeed.y;                                     // 1 = thin pink high-altitude streaks
  vec3 sunLit = mix(uSunCol, vec3(1.0, 0.72, 0.8), 0.25 + 0.4 * high);
  vec3 col = mix(uShadowCol, sunLit, light);
  col += sunLit * pow(max(0.0, light), 3.0) * 0.35;         // silver-lining forward scatter
  col = mix(col * 0.12, col, uDay * 0.85 + 0.15);
  float alpha = d0 * mix(0.95, 0.55, high);
  alpha *= smoothstep(0.0, 60.0, vDepth);                   // fade very near puffs (avoid pops)
  alpha *= 1.0 - smoothstep(1800.0, 2600.0, vDepth);
  gl_FragColor = vec4(col, alpha);
}
