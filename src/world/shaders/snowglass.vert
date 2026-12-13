// The snow glass (task t011, DESIGN.md §7): vertex stage of the glass
// material — passes the plane uv through (the coverage map shares it).
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}