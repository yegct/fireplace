# t024 attempt log (attempt 1)

- Read AGENTS.md, approach.md, LESSONS.md, machine profile, plan, checks.json.
- Layout facts worked out from cabin.js + camera math (verified against the
  planner's draft screenshot `scratch/checks/t024/draft/shots/photo-default-annotated.png`):
  firebox opening world x ~[-1.71, 0.57], top y ~1.54; mantel beam top y ~1.86,
  beam front z 0.62; breast face z 0.4; sign plank centre x ~-0.57 (width 1.12,
  right edge ~-0.01, screen fx ~0.50); window hole starts x ~1.09 (fx ~0.68).
  The locked check region (fx 0.49-0.62, fy 0.15-0.30) is the breast strip right
  of the sign above the mantel: the photo belongs there, leaning on the breast
  face (z 0.4) with its bottom edge on the mantel top (y 1.86).
- Lighting note: at that spot the mouth fire light (below-left, front) hits the
  print at a shallow angle and the deep light only reaches its back; the cool
  moon/ambient fill is comparable. The print's own bright warm albedo (daylight
  selfie) should carry the warm read; verify on screenshots, do not compute.
- Copied scratch/ac_ct_mantel.jpg -> src/assets/ac_ct.jpg (original untouched).
- Writing src/world/photo.js (frame rails + recessed print plane + back board,
  12 deg lean, castShadow/receiveShadow, no PRNG), exposing mantelWorld from
  cabin.js, ?cam=photo preset and window.__demo.photoInfo() in main.js.
- First build + `check --view photo-default,photo-close,photo-seed2`: ALL
  probes and regions pass on the first build (region photo-close mean
  rgb(43,32,26), R-B 17; texture ~10). Screenshots: at the default camera the
  print reads as a small framed portrait right of the sign, unobstructed;
  the close view shows the faces legible and warm.
- Close view shows wide warm/blue-grey diagonal bands top-left: identified as
  the breast's fieldstone mortar grooves (normal-mapped) magnified ~6x at the
  0.46 m preset distance, one groove wall firelit warm, the other moonlit cool.
  Pre-existing scene look, not an artifact of this task; haze pass checked and
  ruled out (pure displacement, no tint, masked off the firebox rect).
- Frame colour 0x6b4e33 read near-black in the close view; warmed to 0x8a6544
  (still reads as a dark timber moulding, grain faintly visible). Region means
  unchanged to the printed precision (frame is ~0.1% of default-view pixels).
- `harness check --all` (background): RESULT: PASS, all 46 views,
  failures: [], frame times ~5-6 ms; state banked (0c4f09fc46). t024 views
  re-confirmed in result.json; full-run screenshots looked at: default view
  shows the small framed portrait right of the sign, unobstructed; close and
  seed-2 views identical in placement and print (determinism), photo's soft
  shadow on the breast visible right of the frame.
- Done: changes.md written. No LESSONS.md entry (nothing platform-general
  learnt; the stone-band look is scene-specific). No questions.