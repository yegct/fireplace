# t017 plan: procedural audio

- New `src/audio/audio.js`: the fully procedural Web Audio graph of DESIGN.md
  §5.8 (roar, crackles/pops, hiss, thuds, wind, ember ticks), created and
  started on the overlay-dismissing keypress with a ~2 s master fade-in, sound
  on by default; `M` mutes; the context suspends on `visibilitychange`. The
  fire bus is panned slightly left (CONFIG.audio.firePan).
- Sync: pop sounds fire from the same `events.onPop` callback that triggers
  `logs.sparkBurst` (same substep, panned to the burst's x); hiss + thud on the
  log-add/landing path, a heavier thud on collapse/shift; the roar's level and
  low-pass follow H plus a slow modulation of the flame brightness readback;
  the wind gain swells with `events.gustVec` (the same gusts that push the
  snow); with no logs the roar goes to ~0 and only soft ember ticks remain.
- `window.__demo.audio()` becomes
  `{ running, muted, roar, pan, counts: { crackle, pop, hiss, thud, tick, wind } }`:
  `running` = graph created and started (false before the gesture; headless
  output may stay silent — checks probe state only); `roar` = the current roar
  level 0..1 derived from H, updated per substep, independent of the master
  fade; `pan` = the fire bus pan; `counts` = sounds triggered since start.
- Risk: no visual change at all (parameter updates only, no frame-time cost);
  the AudioContext may remain suspended in headless Chromium, which is fine —
  the task is checked through the probeable state above.
