// Projection: subtract the pressure gradient to make the velocity field
// divergence-free, then enforce no-penetration at the solid firebox walls
// (left, right, floor). The top stays open so heat and smoke leave up the flue.

uniform sampler2D uVel;
uniform sampler2D uPress;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 vel = texture(uVel, vUv).rg;

  float pR = texture(uPress, vUv + vec2(uTexel.x, 0.0)).r;
  float pL = texture(uPress, vUv - vec2(uTexel.x, 0.0)).r;
  float pB = texture(uPress, vUv - vec2(0.0, uTexel.y)).r;
  float ty = vUv.y + uTexel.y;
  float pT = (ty >= 1.0) ? 0.0 : texture(uPress, vec2(vUv.x, ty)).r;

  vel -= 0.5 * vec2(pR - pL, pT - pB);

  // Solid walls block the normal component of the flow.
  if (vUv.x < uTexel.x * 1.5 || vUv.x > 1.0 - uTexel.x * 1.5) vel.x = 0.0;
  if (vUv.y < uTexel.y * 1.5) vel.y = 0.0;

  outColor = vec4(vel, 0.0, 1.0);
}