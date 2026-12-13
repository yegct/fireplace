// Initial snow coverage for a ?preset= level (task t011): base thickness plus
// a patchy noise layer, boosted along the frame edges and the lower pane
// corners. R = thickness, G = wetness (starts dry).

uniform float uBase;
uniform float uPatch;
uniform float uEdge;
uniform float uCorner;
uniform float uNoiseScale;
uniform float uSeedOff;
uniform float uMaxTh;
uniform vec2 uPaneV;
in vec2 vUv;
out vec4 outColor;

void main() {
  float pn = fbm(vUv * uNoiseScale + uSeedOff);
  float edge = 1.0 - smoothstep(0.0, 0.085, edgeDist(vUv));
  float corner = 1.0 - smoothstep(0.0, 0.12, cornerDist(vUv, uPaneV));
  float th = uBase + uPatch * pn + uEdge * edge + uCorner * corner;
  outColor = vec4(clamp(th, 0.0, uMaxTh), 0.0, 0.0, 1.0);
}