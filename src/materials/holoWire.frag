// ---------------------------------------------------------------------------------------------
// holoWire.frag — holographic wireframe + faint volume fill.
//  * Edges come from barycentric coordinates; fwidth() converts them to a constant pixel width with
//    an anti-aliased falloff (so lines stay crisp at any distance and no triangle diagonals show).
//  * Palette: uCore (#00E5FF) for the line core, uGlowC (#1E90FF) for the halo, uDeep (#003B73) for the fill.
//  * Fresnel rim boost, animated scan-lines, flicker and distance-based fade.
//  * Output is meant for AdditiveBlending with depthWrite=false.
// ---------------------------------------------------------------------------------------------
#include <clipping_planes_pars_fragment>
uniform float uTime;
uniform vec3  uCore, uGlowC, uDeep;
uniform float uGlow;       // global glow intensity multiplier
uniform float uFill;       // volume fill opacity (0.03 – 0.06 typical)
uniform float uScan;       // scan-line strength 0..1
uniform float uLineW;      // line width in pixels
uniform float uEdge;       // per-material edge strength (global "wire density" for the skin)
uniform float uHi;         // hover/selection highlight 0..1
uniform vec3  uTint;       // optional colour override (X-ray internals)
uniform float uTintMix;
uniform vec2  uFade;       // distance fade start / end (view-space metres)
varying vec3 vBary;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vWorldPos;

void main() {
  #include <clipping_planes_fragment>
  // --- anti-aliased barycentric edge: 1 on the line, 0 away from it -----------------------------
  vec3 d = fwidth(vBary);
  vec3 a = smoothstep(vec3(0.0), d * uLineW, vBary);
  float edge = (1.0 - min(min(a.x, a.y), a.z)) * uEdge;

  // --- fresnel rim: silhouettes glow brighter -------------------------------------------------
  vec3 V = normalize(-vViewPos);
  float fres = pow(1.0 - abs(dot(normalize(vNormalV), V)), 2.5);

  // --- scan-lines travelling upwards + subtle flicker ------------------------------------------
  float scan = 0.5 + 0.5 * sin(vWorldPos.y * 5.0 - uTime * 2.2);
  scan = mix(1.0, 0.65 + 0.35 * scan, uScan);
  float flick = 0.94 + 0.06 * sin(uTime * 37.0 + vWorldPos.z * 0.7) * sin(uTime * 11.0);

  // --- distance fade ---------------------------------------------------------------------------
  float dist = length(vViewPos);
  float fade = 1.0 - smoothstep(uFade.x, uFade.y, dist) * 0.8;

  vec3 core = mix(uCore, uTint, uTintMix);
  vec3 glow = mix(uGlowC, uTint * 0.7, uTintMix);
  vec3 deep = mix(uDeep, uTint * 0.25, uTintMix);

  vec3 col = deep * uFill * 2.0;                       // volume fill tint
  col += glow * fres * 0.55 * uGlow;                   // rim light
  col += mix(glow, core, edge) * edge * 1.6 * uGlow;   // edge: halo colour blending to bright core
  col = mix(col, vec3(1.0, 0.95, 0.7) * (edge + fres * 0.5) * 1.8, uHi);
  col *= scan * flick * fade;

  float alpha = clamp(uFill + edge * 0.95 + fres * 0.28 + uHi * 0.2, 0.0, 1.0) * fade;
  gl_FragColor = vec4(col, alpha);
}
