// Downsampled field statistics for the simInfo() readback. Each (low-res)
// texel stores temperature, speed and |divergence| of the current velocity;
// the CPU averages them (and the grate/top/wall bands) after readback.

uniform sampler2D uVel;
uniform sampler2D uScalars;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 vel = texture(uVel, vUv).rg;
  float temp = texture(uScalars, vUv).r;
  float speed = length(vel);

  float uR = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float uL = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x;
  float vT = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;
  float vB = texture(uVel, vUv - vec2(0.0, uTexel.y)).y;
  float div = 0.5 * ((uR - uL) + (vT - vB));

  outColor = vec4(temp, speed, abs(div), 1.0);
}