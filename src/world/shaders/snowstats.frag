// Coverage downsample for the state().snow.coverage readback (task t011):
// one texel per 64x64 block of the 512x512 map, an 8x8 mean at stride 8.

uniform sampler2D uCover;
in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 base = floor(vUv * 8.0) / 8.0;
  float sum = 0.0;
  for (int b = 0; b < 8; b++) {
    for (int a = 0; a < 8; a++) {
      vec2 p = base + (vec2(float(a), float(b)) + 0.5) / 64.0;
      sum += texture(uCover, p).r;
    }
  }
  outColor = vec4(sum / 64.0, 0.0, 0.0, 1.0);
}