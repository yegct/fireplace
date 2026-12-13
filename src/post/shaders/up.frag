// Bloom upsample pass (task t013): tent-filtered 3x3 sample of the coarser
// level, additively blended into the finer one (the material uses
// AdditiveBlending), so each level accumulates the halos of all coarser
// ones into a wide, soft glow. uSrcTexel/uRadius set the tap spread.

uniform sampler2D uSrc;      // the coarser bloom level
uniform vec2 uSrcTexel;      // 1.0 / coarser level size
uniform float uRadius;       // tap spread in coarser texels

in vec2 vUv;
out vec4 outColor;

void main() {
  vec3 c = vec3(0.0);
  float wsum = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y)) * uSrcTexel * uRadius;
      float w = 1.0 - 0.5 * (abs(float(x)) + abs(float(y)));
      c += texture(uSrc, vUv + o).rgb * w;
      wsum += w;
    }
  }
  outColor = vec4(c / wsum, 1.0);
}