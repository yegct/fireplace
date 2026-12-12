# Plan: t001 — minimal page, letterboxed stage, test contract

- Create `src/index.html` (with `<!-- HARNESS:BUNDLE -->`), `src/main.js`
  (boot, rAF loop, URL parsing, test contract), `src/config.js` (the single
  CONFIG object with every DESIGN.md §10 tunable, even unused ones),
  `src/prng.js` (seeded mulberry32, `?seed=` support, random default).
- Renderer clears to a dark warm cabin-wall colour; three flat, visibly
  darker placeholder quads (fireplace/firebox slightly left of centre, window
  upper right, sign above the fireplace) inside a fixed 16:9 stage; at other
  aspect ratios the stage is letterboxed with bars in the wall colour.
- `window.__demo` exposes: `ready`, `frame`, `step(s)` (fixed 1/60 substeps;
  under `harness=1` the sim clock moves only via `step()`), `seed`, and
  `state()` including `time`, `params` ({seed, warp, preset, quality}, numbers
  as numbers) and `letterbox` ({top, bottom, left, right} in CSS px).
- Risk: placeholder quads too close in colour to the wall — the generic
  not-blank check catches that, but keep the blockout clearly readable.
- Result: a dark frame with three distinct dark shapes at the §3 positions;
  bars top/bottom at 1920x1200; time only moves through `step()`.
