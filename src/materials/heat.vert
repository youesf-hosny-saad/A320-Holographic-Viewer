// heat.vert — engine core "heat/stress" shader: passes object position along the engine axis (Z) for the gradient.
#include <clipping_planes_pars_vertex>
varying vec3 vObj;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vObj = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mvPosition.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}
