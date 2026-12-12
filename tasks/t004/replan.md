# t004 replan

t004 accepted on attempt 1; no owner notes, nothing delivered early.

- **worklist.md: unchanged.** t005–t017 still stand. The verdict's note
  (crisp tongues at render time, curl-noise fallback flag if the pressure
  solve misses budget) is already covered by t005's description and the
  existing `CONFIG.sim` flags — no new or changed task needed.
- **approach.md**: two corrections to match the build — the MacCormack
  correction is implemented but off by default (it spiked the temperature
  front at 256x192; plain semi-Lagrangian + t005's domain warp gives crisp
  tongues), and t004's new `simInfo()` probe is now documented in the
  `window.__demo` surface.
- **LESSONS.md**: added one platform fact from t004 useful for the upcoming
  shader tasks (t005, t013, t015): `RawShaderMaterial` + `GLSL3` prepends
  `#version 300 es` but injects no precision/auto-uniforms.
- **questions.md**: nothing to mark (no owner notes).