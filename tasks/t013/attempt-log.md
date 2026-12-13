# t013 attempt log

## Setup (0:15)

- Baseline: `harness check --view flame-perf` passes, median frame time
  3.76 ms at 1920x1200 (limit 16.7) — plenty of headroom for the chain.
- Retired measures that matter: t002 "firebox interior is darker than the
  wall" (t004), t005 "the core is blown out bright" (t007), t003 "stone
  breast reads as fieldstone" (t012) — not run in regression.
- Kept dark-region meanMin measures at risk from ACES: t003-wall-closeup
  [6,4,2], t009-window-close [4,5,8], t011-snow-grows [6,8,12],
  t012-sign-room [8,6,5], t012-sign-close breast [6,5,4]. Exposure is the
  tuning knob (plan says so).

## Plan

- New `src/post/pipeline.js` + `src/post/shaders/{haze,bright,down,up,present}.frag`.
- Scene -> RGBA16F stage target (samples 4 for MSAA, was antialias:true on
  canvas) -> haze (temp field as displacement strength, masked above/around
  the opening, animated by simTime) -> bloom bright/down/up chain (5 mips,
  additive tent upsample) -> present to full-viewport canvas: letterbox bars
  (flat wall sRGB, no grain/vignette), +bloom*intensity, *exposure, ACES
  (Narkowicz), vignette, grain+dither, sRGB encode.
- Canvas becomes full-viewport (letterbox moves from CSS into the present
  shader, per plan); `state().letterbox` numbers unchanged.
- `postInfo()` per plan: hdr, linearTargets, toneMap 'aces',
  toneMapAtPresent, bloom {running, levels}, haze {active, strength},
  vignette, grain. haze.active = H >= CONFIG.post.hazeMinH (0.30; cold
  preset H=0.05 stays off, ember bed alone never counts).
- Haze rect: project the firebox opening rect (world, at the flame planes'
  z) through the fixed camera once; shader maps screen->sim uv affinely,
  opening band v in [0, yScale], headroom above mapped into [yScale, 1].

## First build (0:35)

- All three t013 views pass first try (probes + regions), frame time 5.5 ms
  at 1920x1200 (chain adds ~1.7 ms over the 3.76 ms baseline). Full check
  PASS at exposure 1.0, state banked.
- Look problem: ACES' ~0.21 near-black slope crushed the cold room (sign
  area and wall corners near-black vs the accepted t012 look). The kept
  meanMin margins were wide but the room read wrong.
- Fix: CONFIG.post.exposure = 1.75. Re-ran the dark/warm views: t003-
  wall-closeup [14,9,8] (want [6,4,2]), t009-window-close [32,31,49] (want
  [4,5,8]), t012-sign-room [47,26,12] (want [8,6,5]), warm minDiff regions
  R-B 145-153 (want 25-30). Room mood matches the t012 baseline again.
- The pale washed log slab in the firebox predates t013 (additive front
  flame layer over the logs; see LESSONS.md) — not a regression.

## Full --all at 1.75 (0:52) and the chroma dispute (1:05)

- `harness check --all` at exposure 1.75: everything passes except three
  measures, all the same region/threshold (right log wall warm chroma,
  minDiff R-B >= 8): t008-shell-lit, t008-tracks-h, t009-window-night.
- Evidence gathered by measurement, not prediction: baseline (t012, no tone
  map) [15,9,5] R-B 10 (margin 2); e=1.0 [9,8,8] R-B 1; e=1.75 [12,9,8]
  R-B 4; e=3.2 [20,11,9] R-B 11 passes but the room renders ~2 stops over
  the accepted look (pale grey stone, tan floor vs DESIGN's dark warm
  interior) and t009-window-night lands at exactly 8 (zero margin). The
  prompt lists exposure among the knobs not to tune to satisfy a regression
  measure, and pushing it there would wash the frame.
- Written `tasks/t013/check-dispute.md`: the ACES-family roll-off halves the
  displayed chroma of dim surfaces at any sane exposure; proposes
  recalibrating the floor to 3, a comparison instead of an absolute floor,
  or retiring the three. Stopped there per the dispute instructions; the
  shipped exposure is 1.75 (look-matched, every other measure wide).