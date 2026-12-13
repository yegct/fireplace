# t011 attempt log

## Session 1 (implement)

Plan read: AGENTS.md, approach.md, LESSONS.md, machine profile, DESIGN.md §7,
t011 plan + locked checks, cabin/window/sim/light sources.

Design decisions made up front:

- `src/world/snow.js`: 512x512 RGBA16F ping-pong coverage map over the glass
  (R = thickness, G = wetness), RawShaderMaterial GLSL3 passes reusing
  fire/shaders/quad.vert + common.glsl. One sim pass per substep (growth +
  melt + diffusion + wetness follower), an init pass per preset level, and an
  8x8 block-mean downsample + Float32Array readback (throttled 0.5 s sim time)
  for the `coverage` scalar — same pattern as the fire light readback.
- Sill heap is a CPU scalar (approach.md: "heap scalar -> mesh height"): a
  white box slab on the sill top whose height and room-facing edge recede with
  the scalar. The 512 map covers the glass; the sill heap is part of the same
  snow system (documented in changes.md).
- Glass becomes a ShaderMaterial (was MeshBasicMaterial): samples the outdoors
  target (refracted by wetness runnels) + the coverage map; thickness -> frost
  veil -> opaque bumpy pale snow; faint warm firelight glow term; ends with
  `#include <colorspace_fragment>` (main scene renders straight to the canvas
  — no post chain yet — so linear output must be converted; the include is a
  no-op once the HDR post chain lands). `windowInfo().glassShowsOutdoors` keeps
  working via the uniform.
- Rates retuned per the plan: accumulateRate 0.02 -> 0.0022 (substantial in
  ~5-10 min), sillHeapRate 0.015 -> 0.0028, meltRate 0.08 -> 0.15 so a roaring
  fire (H~0.95, melt ~0.015/s) beats accumulation (0.0014/s effective) with net
  melt; below H 0.85 melt is exactly 0 -> runnels stay exactly 0.
- Preset levels: `snowy`/`heavy` (base 0.30 + patchy 0.5 + edge/corner boosts,
  sill 0.68), everything else `dusted` (base 0.012 + patch 0.045, sill 0.06) —
  the dusting must stay cool/thin so t009's "cool blue night" (b-r >= 10)
  survives.
- Check geometry sanity (rough, to verify on annotated screenshots): with
  cam=window the locked melt region x 0.33-0.46 / y 0.42-0.53 lands on the
  middle-left pane centre; the melt weight peaks at pane centres so that area
  clears first.

Not yet run: build/draft check.

## Session 1, continued — what happened

- First build: two shader compile failures — `patch` is a reserved word in
  GLSL ES 3.0 (renamed to `pn` in the sim shaders). After that the snow-grows
  view passed but the coverage map never grew.
- **The main bug (cost ~40 min): half-float coverage targets.** The per-substep
  thickness increment (~2e-5 at the shipped rate) is below the half-float ulp
  at thickness ~0.1 (~1e-4), so every write rounded back to the same value:
  the map froze pixel-wise a few seconds into any step() while the CPU-side
  sill/runnels kept moving (that mismatch is what pointed at the GPU side).
  Debug path that found it: temporary `uDebug` output of the coverage map
  through the glass + a `calls`/stats call counter in state(); the stats
  readback kept running while returning identical sums, i.e. the map itself
  was frozen. Fix: coverage targets are THREE.FloatType now (recorded in
  LESSONS.md). A 100x-rate experiment had first suggested "the pass is dead"
  — misleading, because at that rate the map saturates during prewarm.
- Look/tune pass (screenshots, not numbers): the first look was a uniform
  milky sheet — the frost veil ramp started too low and the growth mask too
  flat. Retuned: veil smoothstep(0.06,0.45)*0.8 + opaque smoothstep(0.25,0.75),
  growth mask 0.10+1.40*patch (+edge/corner boosts), noiseScale 4.0,
  accumulateRate 0.0015 (2 min = patchy light frost, substantial at 5-10 min),
  meltRate 0.25 with a sharper pane-centre weight (centres clear to night,
  edges/corners keep snow), streak highlight *0.25. melt view now shows
  cleared pane centres with the night through them, frosted borders and
  runnel streaks on the lower panes.
- Full `harness check`: PASS (banked bed3af715d). Regression sample includes
  t009-window-night / t009-window-close / t010-*: the dusted default state
  stays a cool blue night.
- Refactor: moved the six shader sources to src/world/shaders/
  (snowshape.glsl, snowinit.frag, snowupdate.frag, snowstats.frag,
  snowglass.vert, snowglass.frag); snow.js is 270 lines. Check re-passed.
- Useful scratch: scratch/dbg-snow.json (draft view printing state().snow at
  load/60s/120s) — keep for future snow tuning.