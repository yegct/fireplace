// Fullscreen-triangle vertex shader for the sim passes (GLSL3 / RawShaderMaterial).
// three.js prepends "#version 300 es"; geometry is a clip-space triangle (vec3
// positions, z unused) with uv 0..2.
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}