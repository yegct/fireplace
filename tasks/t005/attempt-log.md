# t005 attempt log — Flame rendering

## Setup notes
- First attempt. Locked checks: `flames` (seed=42, step 3, keep) and
  `flame-perf` (seed=7, step 2, keep + frameTime). Regressions in play:
  t004 `fire-glow` (keep, frameTime) and `fire-live` (keep), plus t002/t003 views.
- Plan: delete `src/fire/glow.js` + `shaders/flame.{vert,frag}`; add
  `src/fire/flames.js` + new scene shaders (back/front flame planes, soot plane);
  blackbody LUT (DataTexture) built at startup; animated fbm domain warp scaled
  by local velocity+temperature; additive HDR flames; normal-blended low-opacity
  soot with a tip-driven soot proxy (sim B channel has no source yet).
- `window.__demo.flameInfo()` per plan: layers, additive flag, per-layer
  intensities, lutSize, sootBlending/sootOpacity, placeholderRemoved.
- Time uniforms must come from simTime (not wall clock) so harness screenshots
  stay deterministic.

## Progress
- (session start) read AGENTS/approach/LESSONS/machine profile/t005 plan+checks/
  DESIGN §5.3/t004 notes. Current fire = one additive plane, puffy blobs.
- Built flames.js (back/front/soot planes) + flamePlane.vert/frag, sootPlane.frag,
  noise.glsl; deleted glow.js + flame.vert/frag; main.js wires flames and
  flameInfo(); time uniforms driven by simTime (deterministic under harness).
- Bug 1: noise.glsl prepended before the frag's `precision` statement -> "No
  precision specified for (float)" link failure, firebox black. Fix: precision
  lives in noise.glsl (like common.glsl). Harness truncates console errors to
  the first line; a temporary renderer.debug.onShaderError hook printed the real
  log on one line (removed again).
- Bug 2: top/border fades written as smoothstep(edge, edge+w, v) instead of
  1-smoothstep(...): flames only drew in a sliver at the plane top. Fixed.
- Warp tuning: initial amp was ~3 cells of sample displacement (invisible).
  Now w = 2*(fbm-0.5) plus a fine second octave, amp ~0.26/0.32 scaled by
  speed+temperature and masked off below the grate band (smoothstep(0.10,0.25,
  p.y)) so the core band licks at its top instead of shredding. alpha entry
  smoothstep(0.03,0.22,temp) gives dark edges.
- Soot: plane moved in FRONT of both flame layers (additive front flames re-
  lit the tips otherwise; magenta-opacity test proved the plane rendered).
  Tip-driven density: mid-temperature band * height ramp * fbm, opacity 0.55.
- All t005 measures pass in --view flames; frameTime 0.88 ms.
- Visual iteration: soot needed to be in front of both flame layers (the
  additive front plane re-lit the tips); warp needed ~2x the vector plus a
  fine second octave and a grate-band mask; alpha entry smoothstep(0.03,0.22)
  for dark tongue edges.
- Full `harness check` PASS (flames + flame-perf + t001..t004 regressions),
  frame time 1.27-1.5 ms at 1920x1200; then `harness check --all` PASS.
  Screenshots (seed 42 and 7): torn licking tongues, blown-out yellow-white
  core band, dark soot over the tips, clearly brighter/warmer than the stone.
  State banked by the runner.