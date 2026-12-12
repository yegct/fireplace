# Changes: t001 — minimal page, letterboxed stage, test contract

New files, all under `src/`:

- `index.html` — page template with the `<!-- HARNESS:BUNDLE -->` marker; the
  body background is the dark cabin-wall colour, which shows as the letterbox
  bars around the stage.
- `config.js` — the single CONFIG object holding every DESIGN.md §10 tunable
  (timestep and substep caps, quality tiers, fluid-sim parameters, fuel/H
  constants, snow rates, light intensities, bloom/post, audio). Most entries
  are unused at this stage; they live here so later tasks read one place.
- `prng.js` — seeded mulberry32 PRNG with `?seed=` support and a random
  default seed.
- `main.js` — boot and the test contract. Parses `seed`, `warp`, `preset`,
  `quality` (warp/preset/quality recorded but inert for now). Renderer clears
  to the wall colour; a fixed 16:9 orthographic stage is letterboxed by
  sizing the canvas to the largest 16:9 rect in the viewport and centring it,
  so the page background forms the bars. Four flat dark placeholder quads mark
  the §3 positions: chimney breast, firebox opening (near-black), window
  (cool blue, upper right) and sign (above the fireplace). The rAF loop always
  renders; under `harness=1` simulated time moves only through `step()`, which
  advances the clock in fixed 1/60 s substeps. `window.__demo` exposes
  `ready`, `frame`, `step(s)`, `seed` and `state()` (time, params, letterbox).

Screenshots: the default view is a dark warm-brown frame with three distinct
darker shapes — fireplace left of centre, cool window upper right, sign
centred above the fireplace. At 1920x1200 flat dark bars sit above and below
the centred 16:9 stage. The clock view confirms time moves only via `step()`,
and the params view confirms the URL parameters are parsed and recorded.