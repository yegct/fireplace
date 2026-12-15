# Run report

- Models: implementation `aillm/qwen4-35b` (per-step output limit 64,000 tokens); every other session `aillm/qwen4-35b` (64,000 tokens); the run used these pairs: aillm/qwen4-35b + aillm/qwen4-35b, aillm/qwen4-35b + aillm/qwen4-35b-brief (from 2026-12-12 05:18 MDT), aillm/qwen4-35b + aillm/qwen4-35b (from 2026-12-15 13:52 MDT)
- Branch `qwen4-35b/run-1`; machine profile `framework13-strix-point`
- Harness: e496d2f (from the start), 7c85738 (from 2026-12-12 05:18 MDT), cc6af2f (from 2026-12-14 03:59 MDT), 057b8ad (from 2026-12-15 13:52 MDT)
- Started 2026-12-12 05:01 MDT; finished 2026-12-15 16:39 MDT
- Preflight: gpu ANGLE (AMD, AMD Radeon 890M Graphics (radeonsi gfx1150 LLVM 20.1.2), OpenGL ES 3.2), text ok, image ok, ocSecs 3, tgTps 47.8, ppTps 523, ppTokens 980, nCtx 524288, ocOutput 64000, ocContext 300000
- Model time (sessions): 2.1 h; budget 4.0 h
- Tokens: 5,613,010 in, 3,168,801 out

## Outcome

- Initial plan: 17 tasks, 41 h estimated
- Tasks: 26 done, 0 skipped, 0 split; 0 added after planning (growth to 1.00x)
- Done tasks: 53.0 h estimated, 42.8 h actual in all sessions (ratio 0.81), of which 26.7 h implementation
- Send-backs by the reviewer: 0; rethinks: 0; checks corrected: 2; changes reverted by the guard: 0
- Earlier checks retired: t002-default "firebox interior is darker than the wall" (by t004), t005-flames "the core is blown out bright" (by t007), t003-materials "stone breast reads as fieldstone" (by t012), t008-shell-lit "the right log wall receives warm light" (by t013), t008-tracks-h "the wall beside the fireplace carries warm light" (by t013), t009-window-night "the room beside it stays warm from the fire" (by t013), t007-grows "three logs end up in the firebox" (by t018)
- Reaching for earlier runs' work (archive, other runs' git history): none seen
- Rewinds requested by notes: none
- Final reviews: round 1: more:2; round 2: done; round 1: more:1; round 2: done; round 1: done
- Final build: frame time 5.9 ms median at 1920x1200 (limit 16.7 ms); startup 1.5 s (limit 15 s); all regression views pass

## Tasks

| Task | Title | Outcome | Estimate | Actual, all sessions | Implementation | Attempts | Send-backs | Notes |
|---|---|---|---|---|---|---|---|---|
| t001 | Minimal page, letterboxed stage and test contract | done | 1 h | 55 min | 26 min | 1 | 0 |  |
| t002 | Cabin shell blockout and fixed camera framing | done | 2.5 h | 1 h 9 min | 51 min | 1 | 0 |  |
| t003 | Procedural cabin materials | done | 3 h | 1 h 23 min | 1 h 1 min | 1 | 0 |  |
| t004 | Fire fluid simulation core | done | 3 h | 2 h 12 min | 1 h 41 min | 1 | 0 |  |
| t005 | Flame rendering | done | 2.5 h | 1 h 13 min | 43 min | 1 | 0 |  |
| t006 | Logs and the fuel model | done | 3 h | 1 h 25 min | 57 min | 1 | 0 |  |
| t007 | Emitters, fire heat level H, events and the initial state | done | 3 h | 2 h 28 min | 1 h 43 min | 1 | 0 |  |
| t008 | The fire as a light source | done | 2.5 h | 2 h 36 min | 1 h 58 min | 1 | 0 |  |
| t009 | Window frame, glass and the outdoors | done | 2.5 h | 1 h 22 min | 1 h 2 min | 1 | 0 |  |
| t010 | Falling snow | done | 2 h | 57 min | 28 min | 1 | 0 |  |
| t011 | Snow accumulation and melting | done | 3 h | 2 h 41 min | 2 h | 1 | 0 |  |
| t012 | The "Merry Christmas" sign | done | 2 h | 2 h 23 min | 1 h 46 min | 1 | 0 |  |
| t013 | Post-processing: bloom, tone mapping, heat haze, letterbox present | done | 2.5 h | 2 h 8 min | 1 h 10 min | 1 | 0 | check corrected |
| t014 | Controls, keyboard overlay and debug overlay | done | 2 h | 1 h 39 min | 32 min | 1 | 0 |  |
| t015 | Ember particle system | done | 2 h | 2 h 21 min | 1 h 40 min | 1 | 0 |  |
| t016 | Adaptive quality and the frame budget | done | 2 h | 1 h 7 min | 43 min | 1 | 0 |  |
| t017 | Procedural audio | done | 2.5 h | 1 h 7 min | 38 min | 1 | 0 |  |
| t018 | Auto mode for indefinite burning | done | 2 h | 3 h 10 min | 2 h 1 min | 2 | 0 | check corrected |
| t019 | Fix the flat, washed-out sheet at the firebox base | done | 2 h | 1 h 15 min | 45 min | 1 | 0 |  |
| t020 | Make the window sill (and its snow) visible in the default view | done | 1 h | 1 h 19 min | 49 min | 1 | 0 |  |
| t021 | Auto-mode status row in the debug overlay | done | 0.5 h | 1 h 7 min | 23 min | 1 | 0 |  |
| t022 | Snow melt threshold, runnel direction and gust strength | done | 1 h | 1 h 27 min | 30 min | 1 | 0 |  |
| t023 | Top log settles into a freed bottom slot | done | 1 h | 1 h 21 min | 48 min | 1 | 0 |  |
| t024 | Framed photograph on the mantel | done | 1.5 h | 1 h 40 min | 1 h 5 min | 1 | 0 |  |
| t025 | Make the hanging sign legible in the default view | done | 1 h | 1 h 22 min | 40 min | 1 | 0 |  |
| t026 | Double the mantel photograph, from a higher-resolution source | done | 2 h | 1 h | 25 min | 1 | 0 |  |

## Sessions by phase

| Phase | Sessions | Time | Tokens in | Tokens out | Timeouts | Overflows | Capped steps |
|---|---|---|---|---|---|---|---|
| initial-planning | 1 | 29 min | 34,899 | 31,790 | 0 | 0 | 0 |
| plan | 26 | 11 h 47 min | 1,249,968 | 812,683 | 0 | 0 | 3 |
| implement | 27 | 26 h 45 min | 2,572,222 | 1,825,415 | 0 | 0 | 0 |
| verdict | 26 | 2 h 2 min | 611,475 | 164,332 | 0 | 0 | 0 |
| replan | 26 | 1 h 13 min | 651,927 | 94,218 | 0 | 0 | 0 |
| dispute | 3 | 59 min | 134,076 | 82,661 | 0 | 0 | 0 |
| final-review | 5 | 1 h 6 min | 215,724 | 96,448 | 0 | 0 | 0 |
| showcase | 1 | 24 min | 79,789 | 16,162 | 0 | 0 | 0 |
| reopen | 2 | 1 h 3 min | 62,930 | 45,092 | 0 | 0 | 0 |

"Capped steps" hit the model's per-step output limit (opencode's `limit.output`: 64,000 tokens for implementation, 64,000 tokens for every other session): one long stretch of reasoning cut off before any action.

## Session statistics

- Sessions with statistics: 117; model requests (steps): 2,723; tool calls: 3,651; check runs: 273
- Reasoning: about 82% of the output (by characters)
- Largest context: 229,668 tokens; compactions: 0; longest single step: 30 min
- Generation speed, median of sessions: 28.4 tokens/s as the server measured it; 26.7 tokens/s of step time; prompt processing 467 tokens/s
- Speculative decoding (MTP): 59% of 3,388,029 drafted tokens accepted
- Implementation sessions: median time to the first code edit 21 min

## Segments

This run was reopened for tweaks. Each segment on its own:

| Segment | Started | Finished | Model time | Tasks accepted | Tasks skipped | Harness versions |
|---|---|---|---|---|---|---|
| original run | 2026-12-12 05:01 MDT | 2026-12-13 20:55 MDT | 36 h 16 min | 20 | 0 | e496d2f, 7c85738, cc6af2f |
| reopened (2) | 2026-12-14 04:00 MDT | 2026-12-14 13:25 MDT | 7 h 23 min | 5 | 0 | cc6af2f, 057b8ad |
| reopened (3) | 2026-12-15 13:53 MDT | 2026-12-15 16:39 MDT | 2 h 8 min | 1 | 0 | 057b8ad |

## Open questions

None.

## Final LESSONS.md

> # LESSONS
> 
> Facts about the platform learnt during this run, one or two lines each.
> 
> - (three) Box/PlaneGeometry give every face UVs spanning 0..1 regardless of
>   size; for world-scale tiling bake the repeat into the `uv` attribute per
>   face group (box face order: +x, -x, +y, -y, +z, -z).
> - (three) CylinderGeometry side UVs: u around the circumference, v along the
>   axis; it has three material groups (side, top, bottom cap), so a material
>   array gives the cut ends their own texture.
> - (three) `Texture.clone()` shares the image `Source`, so per-mesh
>   repeat/offset clones of one canvas texture cost no extra GPU upload.
> - (three) A canvas texture wrapping around one axis should sample its noise
>   periodically on that axis; the perpendicular axis seams at every tile.
> - (three) A fullscreen-triangle geometry with a 2-component `position` makes
>   computeBoundingSphere() read an out-of-range z (NaN radius); give it a
>   3-component position even if the shader reads only xy.
> - (three) `readRenderTargetPixels` fills a Float32Array on RGBA32F;
>   HalfFloatType needs manual decode — use FloatType for stats/readback.
> - (three) `RawShaderMaterial` with `glslVersion: THREE.GLSL3` gets
>   `#version 300 es` but no precision injection: the shader and any prepended
>   chunk must each declare their own `precision`, before any functions.
> - (three) In GLSL3 a second `out vec4` needs an explicit
>   `layout(location = N)` or ANGLE refuses to compile; pair with
>   `WebGLRenderTarget({ count: 2 })` and
>   `readRenderTargetPixels(..., textureIndex)`.
> - (three) r187 point-light shadow softness: `LightShadow.radius` scales the
>   PCF Vogel-disk tap offsets, widening the penumbra.
> - (three) Changing `light.shadow.mapSize` at runtime needs
>   `shadow.map.dispose(); shadow.map = null` — the map is only recreated
>   when it is null.
> - (three) `emissiveMap` multiplies the emissive colour: a mostly-black map
>   reads as a black lump at low intensity; for an even glow use a clone with
>   `emissiveMap` null.
> - (three) An AdditiveBlending plane adds over opaque meshes behind it: keep
>   its intensity low relative to what it covers, or it washes them into a
>   flat bright slab.
> - (three) Light layers are matched against the camera's layers only; layers
>   cannot exclude one object from a light.
> - (three) Additive/transparent quads still depth-test against opaque
>   geometry: mesh parts that reach in front of the quad (e.g. yawed log ends)
>   punch holes in it; place such a layer in front of the covered geometry's
>   maximum extent.
> - (three) Filmic (ACES-like) curves desaturate dim display colours: a dim
>   warm surface loses much of its chroma (R-B) through the tone map.
> - (three) A ShaderMaterial writing linear colour into a NoColorSpace render
>   target, sampled by a MeshBasicMaterial, round-trips correctly on the sRGB
>   canvas: hex Colour uniforms appear as authored, no fixups needed.
> - (machine) Exactly coplanar surfaces (an inset plane flush with a box face)
>   z-fight into striped moire at grazing angles under ANGLE here; offset them
>   ~1 cm.
> - (machine) A ping-pong sim texture that accumulates tiny per-substep
>   increments needs FloatType: at values ~0.1 the half-float ulp is ~1e-4, so
>   a ~2e-5 increment rounds away and the map silently freezes (looks like a
>   dead shader, not precision loss).
> - (machine) A WebGLRenderTarget with `samples: 4` and HalfFloatType renders
>   and resolves correctly under ANGLE here.
> - (machine) THREE.Points with vertex texture fetch (state textures sampled
>   by index in the vertex shader) renders correctly under ANGLE here; 1200
>   additive sprites cost nothing measurable.
> - (harness) `harness check` shows only the first line of each console error;
>   three.js shader link errors are multi-line, so hook
>   `renderer.debug.onShaderError` to log a one-line summary of the info logs.
> - (harness) checks.json `{"step": s}` accepts at most 120 s per action;
>   split longer simulated advances into several steps.
> - (harness) check probe values are truncated to ~150 characters in the
>   output; dump long state across several short probes.
> - (harness) draft-check regions need at least one measure field (e.g.
>   meanMin); a label-only region is rejected.
> - (harness) r187's three.module.js imports ./three.core.js; a standalone
>   test page served over HTTP needs both files next to it.
> - (harness) Headless Chromium creates a Web Audio AudioContext after a
>   synthetic keypress with no console error, and node scheduling runs with
>   nothing audible; ctx.state is not a reliable indicator — probe app-side
>   state instead.
> - (harness) A checks.json `js` action has a 15 s wall-clock wait: a long
>   in-page loop (e.g. thousands of `step()` calls, each rendering a frame)
>   reports "did not finish within 15 s", yet the page keeps running and the
>   later actions and probes still evaluate. Keep in-page loops well under it.
> - (harness) A dispute's retire.json is validated when the dispute is judged:
>   "reason" must be 10-400 characters; one malformed entry rejects the whole
>   correction and the check stands, even if the ruling itself was upheld.
> - (harness) A draft probe with a deliberately wrong `equals` value prints the
>   real evaluated expression (truncated ~150 chars) in its FAIL line — the
>   quickest way to read scene state while implementing, no code changes.

## Candidates for the machine profile

Lessons the model marked `(machine)`: facts about this machine, its driver or the pinned three.js version. They are also in [`run/lessons-to-add.md`](lessons-to-add.md), ready to paste: copy the ones that hold into the machine profile by hand (see "Promoting machine facts" in the harness README).

- Exactly coplanar surfaces (an inset plane flush with a box face) z-fight into striped moire at grazing angles under ANGLE here; offset them ~1 cm.
- A ping-pong sim texture that accumulates tiny per-substep increments needs FloatType: at values ~0.1 the half-float ulp is ~1e-4, so a ~2e-5 increment rounds away and the map silently freezes (looks like a dead shader, not precision loss).
- A WebGLRenderTarget with `samples: 4` and HalfFloatType renders and resolves correctly under ANGLE here.
- THREE.Points with vertex texture fetch (state textures sampled by index in the vertex shader) renders correctly under ANGLE here; 1200 additive sprites cost nothing measurable.

## Files

- Final build: [`build/index.html`](../build/index.html)
- Smaller copy for sharing, loading three.js from a CDN: [`build/cdn/index.html`](../build/cdn/index.html) (535 KB instead of 1.7 MB; smoke-checked against the final build in 5 s). Note: the bundled build's own screenshots differ (mean 2.188, changed 0.02723), so the pictures were not compared.
- Showcase: [`showcase/notes.md`](../showcase/notes.md); [burned-down.png](../showcase/shots/burned-down.png), [cold-embers.png](../showcase/shots/cold-embers.png), [debug-overlay.png](../showcase/shots/debug-overlay.png), [fire-close.png](../showcase/shots/fire-close.png), [help-overlay.png](../showcase/shots/help-overlay.png), [melt-runnels.png](../showcase/shots/melt-runnels.png), [opening.png](../showcase/shots/opening.png), [roaring.png](../showcase/shots/roaring.png), [sign-close.png](../showcase/shots/sign-close.png), [snow-frost.png](../showcase/shots/snow-frost.png)
- Final reviews: [round 1](final-review-1.md), [round 2](final-review-2.md), [round 1](final-review-1.md), [round 2](final-review-2.md), [round 1](final-review-1.md)
- Per-task files (plans, checks, attempt logs, patches, verdicts, screenshots): `tasks/<id>/`
