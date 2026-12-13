// One substep of the snow coverage sim (task t011, DESIGN.md §7): growth
// (patchy everywhere, strongest at the frame edges and lower pane corners,
// creeping inward by diffusion), melting k*max(0, H - H_melt) weighted to
// recede from each pane centre outward, and the wetness follower that drives
// the melt runnels while melting and dries out after.

uniform sampler2D uPrev;
uniform float uDt;
uniform float uMelt;      // k * max(0, H - H_melt), per second
uniform float uAccum;     // accumulation rate (thickness per second)
uniform float uSpread;    // frost spread (diffusion) rate
uniform float uMaxTh;
uniform float uNoiseScale;
uniform float uSeedOff;
uniform float uWetRise;   // wetness rise tau while melting (s)
uniform float uWetDry;    // wetness dry-out tau after melting (s)
uniform vec2 uPaneV;
in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 prev = texture(uPrev, vUv).rg;
  float th = prev.x;
  float wet = prev.y;

  // Growth mask: patchy everywhere, strongest along the frame edges and the
  // lower pane corners — the frost fronts start there and creep inward.
  float pn = fbm(vUv * uNoiseScale + uSeedOff);
  float edge = 1.0 - smoothstep(0.0, 0.085, edgeDist(vUv));
  float corner = 1.0 - smoothstep(0.0, 0.12, cornerDist(vUv, uPaneV));
  float gmask = 0.10 + 1.40 * pn + 1.5 * edge + 1.1 * corner;

  // Slow inward spread: blend towards the neighbour mean (diffusion).
  float avg = 0.25 * (
    texture(uPrev, vUv + vec2(uTexel.x, 0.0)).r +
    texture(uPrev, vUv - vec2(uTexel.x, 0.0)).r +
    texture(uPrev, vUv + vec2(0.0, uTexel.y)).r +
    texture(uPrev, vUv - vec2(0.0, uTexel.y)).r);
  th = mix(th, avg, clamp(uSpread * uDt, 0.0, 0.2));

  // Accumulation, saturating as the map fills.
  th += uAccum * gmask * (1.0 - smoothstep(0.7, 1.0, th / uMaxTh)) * uDt;

  // Melting: only above H_melt, and only where the pane weight allows it.
  th -= uMelt * meltWeight(vUv, uPaneV) * uDt;
  th = clamp(th, 0.0, uMaxTh);

  // Wetness: runnels while melting, dry out afterwards.
  float wetTarget = (uMelt > 0.0) ? min(1.0, uMelt * 30.0) : 0.0;
  float tau = (uMelt > 0.0) ? uWetRise : uWetDry;
  wet += (wetTarget - wet) * (1.0 - exp(-uDt / tau));

  outColor = vec4(th, wet, 0.0, 1.0);
}