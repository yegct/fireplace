# t009 attempt log (attempt 1)

## Plan
- New `src/world/window.js`: timber frame + mullions (2 cols x 3 rows) + sill +
  glass in the existing wall opening; outdoors = own ortho scene with one
  nightscape shader quad (sky gradient, stars, moon, horizon glow, two soft
  pine lines, snow ground) rendered to a small HalfFloat target (~320x256),
  sampled by the glass with MeshBasicMaterial (unlit -> stays cool regardless
  of fire; lights are per-scene so the fire lights never reach it).
- cabin.js: drop the placeholder fill + old flat frame boxes, delegate to
  buildWindow, export windowWorld + the handle.
- main.js: cam=window preset (fit the frame to ~80% of view height),
  windowInfo() on __demo, outdoors update hooked into the frame loop and
  step() (re-renders only when simTime changed -> under harness=1 the render
  counter grows exactly with step()).
- Regression views that watch the window: t002 default "window opening stands
  out" (differsFrom by 4), t008 shell-lit "window stays cool and blue"
  (blue-red >= 10), t008 no-fire-window "cold window brighter than dark room"
  (brightness +8 vs left wall). Sky must stay clearly blue AND at least as
  bright as the old emissive placeholder (0x0e1a2e + cool diffuse).
- Note: the plan says document cam=window in approach.md, but this session
  may only change src/ + the task files; documenting in changes.md instead.

## Log
- (start) Read AGENTS.md, approach.md, LESSONS.md, machine profile, DESIGN.md,
  t009 plan+checks, t001/t002/t008 checks, cabin.js, main.js, light.js.
  t001's "default" view (window placeholder measure) is NOT kept; only the
  three views above measure the window.
- First build passed every t009 probe/region and the full check on the first
  run (frame time 2.7 ms). Screenshots then drove the art fixes, not the
  numbers:
  1. pine line as one triangle-wave ribbon read as a sawtooth fringe ->
     per-cell conical trees (pow(tri,1.35), per-cell height hash, tier notches).
  2. tree bases zigzagged against a bright band below the horizon: the band
     was sky horizon colour + glow seen between the base "teeth". Fixed by
     moving the horizon (gline 0.30 -> 0.345) so the sky/ground boundary and
     the pine bases hide behind the lower mullion bar; glow stays a wide faint
     band above it, ground dark with slight fbm.
  3. band mask (smoothstep around gline) keeps the snowfield visible between
     trees instead of a full-height silhouette.
- Verified with a draft check (scratch/t009-extra-checks.json) that the
  unkept t008 no-fire-window measures still hold: cold window brightness 46.5
  vs dark room 5 (+41.5, want +8) and blue-red 36 (want 10).
- harness check: PASS; harness check --all: PASS (17 views; t008's
  no-fire-window/hearth-close are not kept views so --all does not run them).
- approach.md could not be updated (session may only touch src/ + task files);
  cam=window and windowInfo() are documented in changes.md instead.