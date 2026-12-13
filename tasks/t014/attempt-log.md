# t014 attempt 1 log

- Read AGENTS.md, approach.md, LESSONS.md, machine notes via guide, plan.md,
  checks.json, DESIGN.md §9. Current state: no `src/ui/` yet; main.js has a
  bare Space/L keydown listener; `state()` lacks helpShown/debugShown/timescale/
  fps/muted; `step()` does not scale by timescale; no setTimescale.
- Plan: new `src/ui/overlays.js` (DOM panels in one container anchored to the
  stage rect, 300 ms opacity fades, help bottom-left x .02-.20 y .70-.96,
  debug top-left x .02-.20 y .05-.30, warm text on dark wood); key routing in
  main.js (shown -> any key only dismisses; H/Enter show; D toggles debug;
  brackets double/halve timescale clamped 1-32; F fullscreen; M mute flag);
  `step(s)` advances `s*timescale` sim seconds under harness=1 (fixed dt,
  more substeps); real-time accumulator scaled by timescale; fps EMA in the
  frame loop; debug DOM throttled to ~10 Hz while shown.
- First build: all 7 views passed on the first run (probes + regions ok).
  Screenshot review caught two overlay bugs the probes could not: the debug
  row labels were built with the div() helper (block-level), so every
  label/value pair wrapped to two lines and the three log rows were clipped
  by the panel's overflow:hidden. Fixed: labels are spans now; the panel
  shows fps / time / H / snow / sim res / per-log slot, phase, mass.
- main.js grew past the ~400-line guideline, so the key router + fullscreen
  moved to src/ui/controls.js (owns timescale and muted; main reads them via
  getters). main.js is 470 lines now.
- `harness check`: RESULT: PASS (generic: startup 1.5 s, median frame 5.49 ms
  at 1920x1200). `harness check --all`: PASS, all 24 regression views. Both
  states banked. changes.md written; attempt done at ~32 min.