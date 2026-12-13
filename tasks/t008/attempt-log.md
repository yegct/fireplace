# t008 attempt log (attempt 1)

## Setup analysis (before building)

- Current rig to replace: cabin.js placeholder (HemisphereLight 3.5 +
  PointLight 26 at (0.1,1.45,2.8) + moon DirectionalLight 0.7). No post
  pipeline yet (t013): renderer writes straight to canvas, sRGB out,
  NoToneMapping — so screen values are linear->sRGB of the lighting.
- Logs already set castShadow/receiveShadow (logs.js); coal bed
  receiveShadow. Grate + shell need flags set in cabin.js.
- Geometry facts (computed from cabin.js stage rects, camera (0,1.7,6.4)
  fov 30): firebox opening x -1.71..0.57, y 0.16..1.54 at z=0.4 plane,
  recess to z=-0.3; breast right edge x≈0.92; mantel front face z=0.62,
  y 1.54..1.86; hearth top y=0.14, z 0.4..0.95; logs rest y≈0.22..0.68,
  z -0.21..0.31.
- Key consequence 1: a light *behind* the mantel front plane (z<0.62)
  cannot light the mantel front face (NdotL<0). So one light goes deep in
  the firebox (shadow caster, behind/above the logs, projects their shadows
  forward onto firebox floor + hearth) and one at the firebox mouth
  (z≈0.75-0.8, under the mantel) for mantel front, surround, hearth and
  room spill. Task says "one or two warm point lights"; plan demands the
  fire light spill onto the shell — the mouth light is how.
- Key consequence 2: the breast must NOT cast shadows (only logs+grate,
  per task), otherwise the firebox lights cannot reach the side walls at
  all and "the right log wall receives warm light" (R-B>=8) fails.
- Key consequence 3 (color): the locked check "the light turns yellower as
  the fire gets hotter" measures fireColor b/r DECREASING with heat.
  CONFIG's old pair (cool 0xff8a3c -> hot 0xffd9a0, blackbody style) has
  b/r INCREASING, so it would fail the locked check. Chosen pair: cool
  0xff9e4d (pale amber, linear b/r≈0.074) -> hot 0xffc71a (deep gold,
  b/r≈0.010): the hot end is visibly yellower (g 0.57 vs 0.34 linear) and
  b/r falls with H. Warm r>g>b holds across the ramp.
- Regression risks spotted (to verify by running):
  - t002 default "firebox interior is darker than the wall" (darkerThan by
    6): the placeholder currently keeps the wall bright; removing it drops
    the wall to fill-only levels while the firebox (flames + fire light)
    stays bright — this measure looks likely to fail by design. If it
    fails, dispute it (it also contradicts t004 fire-glow "firebox glows
    brighter than the wall" and t007 grows "fed fire brighter than wall").
  - t003 wall-closeup meanMin [6,4,2] and t007 empty grate meanMin [2,2,2]
    depend on the cool fill being strong enough; the no-fire window check
    (window brighter than left wall by 8, window emissive ≈ 25 brightness)
    caps how strong. Balance via moonlightIntensity (~0.35-0.5).
- Light drive: intensity = candela * (heatFloor + (1-heatFloor)*H) *
  flameNorm(readback) * flicker(t); readback = fireSim.info().meanTemp
  (the 64x48 downsampled flame-target readback = fireBrightness()),
  throttled to every ~0.2 sim seconds so step(120) does not sync the GPU
  7200 times. Under harness=1 simTime is frozen between step() calls, so
  throttling on sim time gives exactly one readback per step().
- Flicker: 4 incommensurate sines (rad/s ≈ 1.9, 6.9, 12.7, 23.3), per-light
  phase offsets; guarantees the "flickers as time advances" probe.

## Build log

- v1 (lights rig): light.js with deep shadow-caster + mouth light, cool
  ambient + moon fill; cabin placeholder rig removed; shadow flags set in
  cabin.js (grate casts, shell receives); main.js wires update() per frame
  and step(), ?cam=hearth, lightInfo(). First full check: PASS, 2.7 ms
  frames. One probe failed first (sceneFlag exact-match vs 'log-' prefix) —
  fixed with prefix matching.
- t002's "firebox interior is darker than the wall" turned out already
  retired by t004 (the check run says so), so the placeholder removal cost
  no regression dispute. t003 wall-closeup passes with margin (mean
  rgb(17,10,6) vs [6,4,2]).
- hearth-close v1 framed the firebox interior only; log shadows not
  visible: the deep light sat too high (its log shadows landed on the
  firebox floor) and the mouth light washed the hearth. Debugged with a
  temporary draft check file (scratch/t008-debug-checks.json) + a
  __demo.shadowDebug() raycast: rays to the hearth top do hit log-1, and
  the front hearth band measures ~20 brightness levels darker than the mid
  band — the shadow was there but subtle and the view compressed it.
- v2: deep light lowered to y0+0.56, z midZ-0.21 (shadow throw reaches the
  hearth), shadow camera near 0.02 (logs sit centimetres from the light),
  deepCandela 5->6, mouthCandela 3->2.8 (less wash on the hearth shadow),
  hearth camera raised to y 1.0 / z 3.2 so the hearth top reads as a band.
  Result: a clear darker zone across the back of the hearth top in
  hearth-close; wall warm margin still ok (R-B 10-11 vs the locked 8).
- Final: `harness check` PASS and `harness check --all` PASS; banked.
  Frame times ~2.7-3.0 ms at 1920x1200 with the shadow cube map on.