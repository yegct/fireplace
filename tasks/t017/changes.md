# t017 changes: procedural audio (DESIGN.md §5.8)

- New `src/audio/audio.js`: the fully procedural Web Audio graph — brown-noise
  roar (low-passed; level and cutoff follow H plus a slow modulation of the
  flame-brightness readback), band-passed noise-burst crackles whose rate
  scales with H, pops fired in the same substep as the visual spark bursts and
  panned to the burst's world x, a sizzle when a fresh log is added plus a
  faint sustained hiss while it catches, low thuds on landing and a heavier
  thud-with-crackle on collapse, muffled wind swelling with the same gust
  vector that pushes the snow, and occasional soft ember ticks once no log is
  burning. The fire bus sits slightly left (pan -0.15); the master gain fades
  in over ~2 s when the AudioContext is created and started on the
  overlay-dismissing keypress; sound is on by default; `M` mutes; the context
  suspends while the tab is hidden.
- Wiring: `main.js` creates the graph before the event scheduler and routes
  the pop/land/collapse/add-log hooks into it, and feeds it H, log output,
  gust and brightness every substep; `controls.js` reports the dismiss gesture
  and mute toggles; `logs.js` gains a landing hook and a fuel summary;
  `config.js` gains the audio tuning knobs. The graph draws from its own PRNG
  stream, so earlier tasks' seeded determinism is untouched.
- `window.__demo.audio()` now returns `{ running, muted, roar, pan, counts }`
  (roar = 0..1 level from H, updated per substep; counts = sounds triggered
  since start), which is what the checks probe.
- No visual change: the screenshots show the same scene as before — the
  established two-log fire at start, the hotter three-log fire in audio-roar,
  and the cold moonlit room with the ember glow in audio-embers. `harness
  check` and `harness check --all` pass; frame time median ~5.5 ms.