# t025 attempt 1 log

- Read AGENTS.md, plan, checks.json, approach.md, LESSONS.md, machine profile,
  src/world/sign.js, signtexture.js, fire/light.js, cabin.js, config.js.
- Baseline (`harness check --view sign-legible,sign-lettering-close`):
  face region mean rgb(49,23,9) vs required [52,30,8]; close view rgb(43,23,11)
  vs [45,26,8]. Lettering texture and breast measures already passed.
- Diagnosis (geometry, measured via draft-probe dumps): mouth light at
  (-0.58, 1.12, 0.78); plank face at y 1.9-2.3, z 0.52. The face catches the
  mouth light at NdotL ~0.26 from ~1 m (decay 2), i.e. grazing light ~1/8 of
  what the mantel front (0.4 m away) gets; the mantel does not cast shadows,
  so there is no occlusion to unblock — the face simply receives little fire
  light and its dark wood albedo (base 116,91,64) made it read as a dark
  rectangle. Deep light cannot reach the face at all (behind its plane).
- Change 1 (signtexture.js): wood base 116,91,64 -> 168,132,93 (lighter
  weathered wood; the dark #231a11 lettering paint then carries the contrast,
  which is one of the task's two offered levers). Distress (specks, streaks,
  chips, grain re-lay) untouched. Result: face rgb(75,36,11), close
  rgb(60,31,12) — both views pass with margin; both lines legible at 1x.
- Change 2 (sign.js, signtexture.js): rope radius 0.0115 -> 0.014 and hemp
  base #8f7448 -> #a5865a so the hangers read against the dark stone; in the
  default view they show as tan strands, in cam=sign the twist is clear.
- No light, exposure, fog or other-object changes: scene mean rgb moved
  (60,39,22) -> (61,39,22); breast-above-sign region unchanged at (25,19,13),
  so the soft wall shadow and the rest of the exposure are intact.
- `harness check` PASS, then `harness check --all` PASS (45 views).
- Useful scratch tool: scratch/draft-dump.json — a draft view whose probes
  use `equals: 0` prints the real evaluated value of any `window.__demo`
  expression in the FAIL line (truncated to ~150 chars); the quickest way to
  read scene state without adding code.