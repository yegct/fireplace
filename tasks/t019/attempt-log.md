# t019 attempt log

## Attempt 1

- First check (front layer as shipped): base-default/base-hearth regions washed
  out, mean rgb(246,220,116) / (244,229,169), texture 2.34 / 1.43. Screenshots
  show the pale straight-edged sheet over the log band plus a dark triangular
  fragment at the front log's left end.
- Experiment: front layer intensity 0 -> both hearth measures pass (texture
  7.6, R-G 62) and the logs read as charred cylinders. The front flame layer
  IS the sheet: it samples the sim's emitter band (emitters.frag `band` is a
  flat horizontal band, top edge at ~1 log radius above the axis), where temp
  saturates, so its additive emission is a uniform pale sheet with the band's
  straight top edge.
- Experiment: soot opacity 0 with front on -> triangle persists: not soot.
- Experiment: front shader emits its alpha mask as grey (debug uniform) ->
  mask is one big blob (temp high everywhere at base); the triangle is a place
  the mask adds nothing.
- Experiment: front material depthTest false -> triangle disappears. So the
  triangle was depth occlusion: the front log's yaw (+-0.045 rad) swings its
  ends (x = +-0.75) forward to z ~0.345, through the front plane at
  frontZ-0.08 = 0.32. The "triangular fragment" is the yawed log end cap
  poking in front of the sheet. Fixed by moving the front plane to
  frontZ-0.04 (0.36) and the soot plane to frontZ-0.02 (0.38), in front of all
  log geometry, behind the breast face at z 0.4.
- Fix built: front layer reworked (flamePlane.frag): uBaseWarp lets the warp
  act at the grate band; uTongue thresholds a warped-coordinate fbm into
  licking tongues with open gaps; intensity 2.9->0.6, warpAmp 0.32->0.5.
  Both t019 views pass with the first version (hearth R-G 53?/texture 5.7;
  default passes too).
- Remaining polish: tongues still slightly columnar; iterating the tongue
  mask (warped coords + second octave + upward crawl).
- Final tongue mask thresholds `fbm(q*...) + 0.5*fbm(q*2.3...)` (q = the
  warped sim sample point) at smoothstep(0.55, 0.95): tongues bend with the
  flow warp, boundaries organic. Both t019 views pass with margin (default
  texture 4.43, R-G 53; hearth texture 5.77, R-G 56).
- Checked the `roaring` regression shot (t013-post-chain): its pale band at
  the base is the fresh uncharred logs under fire light (verified by re-running
  with front intensity 0: the pale cylinders remain). Fuel model working as
  designed; left alone.
- `harness check` and `harness check --all`: RESULT: PASS. Frame time median
  5.5-5.7 ms of 16.7.