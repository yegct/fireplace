// Divergence of the velocity field (the source term for the pressure solve).
uniform sampler2D uVel;
in vec2 vUv;
out vec4 outColor;

void main() {
  float uR = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float uL = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x;
  float vT = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;
  float vB = texture(uVel, vUv - vec2(0.0, uTexel.y)).y;
  float div = 0.5 * ((uR - uL) + (vT - vB));
  outColor = vec4(div, 0.0, 0.0, 1.0);
}