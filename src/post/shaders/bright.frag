// Bloom bright pass (task t013): threshold with a soft knee over the linear
// HDR image, box-downsampled to bloom level 0. Only the HDR cores (flame
// centres, coal seams, emissive window) pass; the lit room stays out.
// uTap = half of the destination texel size in uv: the four taps then average
// exactly the 2x2 source block each destination pixel covers.

uniform sampler2D uSrc;
uniform vec2 uTap;
uniform float uThreshold;
uniform float uKnee;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec3 c = texture(uSrc, vUv + vec2(-uTap.x, -uTap.y)).rgb
         + texture(uSrc, vUv + vec2( uTap.x, -uTap.y)).rgb
         + texture(uSrc, vUv + vec2(-uTap.x,  uTap.y)).rgb
         + texture(uSrc, vUv + vec2( uTap.x,  uTap.y)).rgb;
  c *= 0.25;
  float br = max(c.r, max(c.g, c.b));
  // Soft knee (Codex-style): values below the threshold contribute nothing,
  // the knee band rolls in, above it the excess passes through.
  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-5);
  float w = max(soft, br - uThreshold) / max(br, 1e-5);
  outColor = vec4(c * w, 1.0);
}