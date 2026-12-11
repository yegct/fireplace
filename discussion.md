# Discussion: Christmas Fireplace

Record of what the owner clarified before planning. Decisions here override
`DESIGN.md` where they conflict.

## Priorities

- **Core first.** The must-haves are the fire and fuel model, the cabin and
  fireplace shell, and the window with snow accumulation/melting. The
  composition, lighting and firebox are part of the core.
- **Stretch features**, planned late and simplified or cut if they threaten
  quality or frame time: ember particle system, heat haze, extra post
  (vignette/grain), and the full audio system.
- **Full procedural audio is still in scope** as a late part of the worklist:
  roar, crackles/pops, hiss, thuds, wind, dying-fire ticks, stereo placement,
  `M` mute, started on the overlay-dismissing keypress. Cut or reduce if it
  endangers the visuals.

## Performance

- **60 fps at 1920x1200 is a hard budget** (the generic check).
- Build the **adaptive-quality ladder from the start** (bloom quality, Jacobi
  iterations, sim resolution, ember count), as in §10. Prefer conservative
  starting settings with margin; adapt down rather than ship a heavy default.
- Never drop the fire itself to recover frame time.

## The fire

- **Real Eulerian fluid solver as specified** in §5.2 is a requirement, not
  just inspiration. Use the design's curl-noise fallback only if the measured
  cost cannot be afforded at 60 fps.
- Dynamics are the product. Long-run behaviour (ignition ramp, burn-down,
  coaling, dying fire, ember glow, snow cycle) matters as much as the look of
  any single frame. Checks may probe simulation state across simulated time,
  not only pixels.

## Aspect ratio

- **Classic letterbox of a fixed 16:9 stage**: scale the whole composition to
  fit the viewport, keeping the fireplace, window and sign fully visible, with
  bars wherever the viewport disagrees with 16:9, in the dark cabin-wall
  colour.
- This replaces the design's "wider screens extend the log wall left and right"
  rule.

## URL parameters and testing

- In addition to `?seed=N`, test-only URL parameters are allowed and should be
  documented in `approach.md`. Agreed families:
  - **state presets** that put the scene honestly into a named state (for
    example no logs, heavy snow, roaring fire), using the same simulation and
    render code, and
  - **fast-forward** (e.g. `?warp=120`) that advances the real simulation by a
    number of seconds at load.
  These are for checks only, not surfaced in the UI.
- Keep presets honest: they choose an initial state; they do not bypass the
  fire, fuel or snow logic.

## Seeding

- **Random seed per load by default**, so the fire (and snow noise, sway) varies
  between visits; `?seed=N` reproduces a run.
- Scene **layout and procedural textures stay fixed**; the seed affects the
  simulation, events and animated noise, not what is where.
- Because the default seed varies, every check must pass an explicit seed (and
  any presets it needs). Regression views must not depend on the default seed.

## Choices left to the implementer

No owner input needed on these; the design already delegates them or they are
ordinary implementation choices:

- Sign lettering on one or two lines, and the sign's exact size/proportions,
  chosen by legibility.
- Fireplace opening shape, exact stone/timber proportions, and camera framing
  within the §3 composition.
- The internal split of the simulation, render pipeline and modules.
- Whether audio is silent under `harness=1` (it need not be exercised by
  checks).
- Pre-warming the simulation at startup so the first frame matches the §10
  initial state (two burning logs, `H` settled near 0.65) rather than showing a
  ramp-up.
