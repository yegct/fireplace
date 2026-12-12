// Vorticity (the scalar curl of the 2D velocity): omega = dv/dx - du/dy.
// Stored in .r for the vorticity-confinement pass.

uniform sampler2D uVel;
in vec2 vUv;
out vec4 outColor;

void main() {
  float vR = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;
  float vL = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y;
  float uT = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;
  float uB = texture(uVel, vUv - vec2(0.0, uTexel.y)).x;
  float omega = 0.5 * ((vR - vL) - (uT - uB));
  outColor = vec4(omega, 0.0, 0.0, 1.0);
}