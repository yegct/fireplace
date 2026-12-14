# t022 attempt log (attempt 1)

- Read task/plan/checks. Changes made up front:
  - config.js: meltThreshold 0.85→0.75, meltRate 0.25→0.75 (comments
    updated, incl. the "~0.15/s at H~0.95" melt figure); wind.gustShare
    0.6→0.3 with a short comment.
  - snowglass.frag: the three runnel octaves' time term flipped
    `- uTime * s` → `+ uTime * s` (features then sit at uv.y = (c - t*s)/k,
    scrolling toward uv.y=0 = down the pane); comment extended.
  - snow.js: exported `runnelsScrollDown()` — regexes the imported shader
    source for `uv.y * k + uTime` (down) vs `- uTime` (up) octaves, so the
    probe flag reflects the actual shader text.
  - main.js: `window.__demo.snowInfo()` = snow coverage info() + gustShare +
    runnelsScrollDown (the new probe surface the plan calls for).
- Verified by grep that nothing else reads meltThreshold/meltRate/gustShare;
  window.js's gustScale (0.0075 * gustShare) and windowInfo().snow.gust/
  .layers already exist for the gust-slant probes.
- Next: build + run the three locked views, tune nothing unless a measure
  genuinely fails.
- First build passed everything with no tuning: melt-threshold 6/6 probes,
  runnels-down 5/5 + both regions, gust-slant gust peak 0.0335 (limit
  0.045; the old 0.6 share would peak near 0.067). Screenshots checked:
  melted panes show the night, vertical runnel streaks on the glass, frosted
  window cool in the default view.
- `harness check` RESULT: PASS (banked 43e4f1d7f3); `harness check --all`
  RESULT: PASS over all 40 regression views (banked 1982dae2cc). Frame time
  median 5.8-6.0 ms at 1920x1200. No LESSONS.md additions (nothing new about
  the platform); no questions.