# t017 attempt log (attempt 1)

## Plan read-through
- Checks: audio-start (gesture starts graph, pan<0, muted false, fire region),
  audio-mute (M toggles, state().muted === audio().muted), audio-roar (H rises
  after 3rd log, roar tracks it, crackle count > 0), audio-log-sounds (hiss +
  thud counts rise on addLog+land), audio-pops (pop count rises over step 120
  alongside eventCount), audio-embers (preset=empty: running, roar < 0.3,
  hearth not black).
- `audio()` must become `{ running, muted, roar, pan, counts: {...} }` per plan.
- Wiring points found: controls.js help-dismiss branch (gesture), events onPop
  (main.js), logs.js landing (needs an onLand ctx hook) and collapse (onSpent
  already exists), addLog wrapper for the hiss, per-substep audio.step in
  substepAll with H/output/alive/catching/gust/brightness(fireLight.glow).
- Audio uses its OWN rng stream derived from the seed so the shared PRNG
  stream (events, sim noise) is untouched -> earlier tasks' determinism holds.
- Counts must rise even if the headless AudioContext stays suspended: count at
  the scheduler/hook, create nodes only if the graph exists; wrap everything
  in try/catch so no console errors.

## Work log
- (start) Writing src/audio/audio.js, config knobs, main/controls/logs wiring.
- Wrote src/audio/audio.js (~370 lines): brown-noise roar (lowpass cutoff +
  gain follow H and a slow follower of fireLight.glow), bandpass noise burst
  helper for crackles/pops/ticks/sizzle, sine-drop thump for landings and
  collapses, sustained highpassed hiss while a log catches, bandpassed wind
  swelling with |gustVec.x|, ember ticks when no log is alive. Own rng stream
  (seed ^ 0x5f3759df) so the shared PRNG is untouched. Everything wrapped in
  try/catch; counts increment even when the context is silent.
- config.js: added roarTauSeconds, brightnessRef/Tau, cracklePerMinute,
  hissCatchLevel, tick gap range, windBase/windGustGain/gustRef, panSpread.
- main.js: createAudio before createEvents; onPop -> logs.sparkBurst +
  audio.pop(p.x) (same substep); addLogWithSound wrapper (hiss on success)
  used by controls and __demo.addLog; logs.step ctx gains onLand (thud) and
  onSpent (collapse = bed.feed + heavy thud + crackle); audio.step per
  substep with H/output/alive/catching/gust/brightness; __demo.audio() ->
  audio.info().
- controls.js: onDismissOverlay fired in the help-dismiss branch (the
  §5.8 gesture -> audio.start()), onMute after the M toggle.
- logs.js: fuelInfo() {output, alive, catching}; onLand hook on first
  contact.
- Build OK (1417 KB). Running harness check.
- harness check: RESULT: PASS on the first run — all six t017 views and the
  10-view regression sample; frame time median 5.47 ms (limit 16.7). Screenshots
  checked by eye: audio-start shows the established fire (region mean
  rgb(221,165,62)), audio-roar a hotter three-log fire (rgb(242,202,81),
  texture 2.37), audio-embers the cold moonlit room with the ember glow and a
  hearth region at rgb(18,9,8) — not crushed to black.
- Running harness check --all (full regression) before writing changes.md.
- harness check --all: RESULT: PASS (all 30 regression views; frame times
  ~5.5-5.7 ms). Wrote tasks/t017/changes.md; added one LESSONS line about
  headless Chromium's AudioContext. Done.