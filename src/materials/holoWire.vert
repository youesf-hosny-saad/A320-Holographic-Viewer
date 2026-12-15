// ---------------------------------------------------------------------------------------------
// holoWire.vert — vertex stage of the holographic wireframe material.
// Passes the barycentric coordinate (aBary) and view-space data to the fragment shader.
// Supports InstancedMesh (seats, fan blades, windows) through three's USE_INSTANCING define.
// ---------------------------------------------------------------------------------------------
#include <clipping_planes_pars_vertex>
attribute vec3 aBary;          // per-vertex barycentric coordinate (+10 on a component hides that edge)
varying vec3 vBary;
varying vec3 vNormalV;         // view-space normal (for fresnel)
varying vec3 vViewPos;         // view-space position (for fresnel + distance fade)
varying vec3 vWorldPos;        // world position (for scan-lines)

void main() {
  vBary = aBary;
  vec4 lp = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    lp = instanceMatrix * lp;
    n = mat3(instanceMatrix) * n;
  #endif
  vec4 wp = modelMatrix * lp;
  vWorldPos = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  vViewPos = mvPosition.xyz;
  vNormalV = normalize(mat3(viewMatrix) * mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}
