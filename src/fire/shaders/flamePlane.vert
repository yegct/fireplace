// Vertex shader for the firebox flame/soot planes (scene meshes, normal
// camera). Plain pass-through: the planes face the fixed camera and all the
// work (domain warp, blackbody lookup) happens per fragment.
in vec3 position;
in vec2 uv;
out vec2 vUv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}