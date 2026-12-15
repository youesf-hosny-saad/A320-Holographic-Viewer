// sky.vert — sky dome: forwards the world-space view direction.
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);  // dome follows the camera (no translation)
  gl_Position = p.xyww;                                                       // always at far plane
}
