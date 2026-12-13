// Bloom downsample pass (task t013): 2x2 box from one mip level to the next
// (half resolution each). uTap = half of the destination texel size in uv.

uniform sampler2D uSrc;
uniform vec2 uTap;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec3 c = texture(uSrc, vUv + vec2(-uTap.x, -uTap.y)).rgb
         + texture(uSrc, vUv + vec2( uTap.x, -uTap.y)).rgb
         + texture(uSrc, vUv + vec2(-uTap.x,  uTap.y)).rgb
         + texture(uSrc, vUv + vec2( uTap.x,  uTap.y)).rgb;
  outColor = vec4(c * 0.25, 1.0);
}