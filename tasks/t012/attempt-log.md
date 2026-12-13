# t012 attempt log

## Setup facts (from reading, before building)

- Layout (scratch/t012-layout.mjs replicates cabin.js stage math): firebox
  opening x -1.75..0.58, y 0.13..1.54 on the breast front (z=0.4); mantel
  y 1.54..1.86 (z -0.05..0.62); breast x -2.10..0.93, top y 2.9; frame top
  at y~2.72 on the breast plane. Firebox centre x = -0.583.
- Locked check region (sign-room / sign-sway): fx 0.22..0.58, fy 0.06..0.30
  -> world x -1.57..0.45, y 1.78..2.52 at z~0.5. So the plank must hang on
  the breast ABOVE the mantel, from hooks (mantel-top hanging would put the
  plank below y=1.86, outside the region). Plan: hooks y~2.61, plank centre
  y~2.10, z~0.50, plank 1.12 x 0.42 x 0.05, two rope hangers.
- Shadow geometry: the deep fire light (z=-0.16) is behind the breast front
  plane, so it can NEVER shadow the sign onto the breast (rays go away from
  the wall). The mouth light (z=0.78, y=1.12, in front/below) is the only
  fire light that throws the sign's shadow onto the breast (band above the
  plank, y~2.25..2.72). It currently has castShadow=false; enabling it adds
  log/grate shadows only inside the dark firebox (mouth is outside the
  opening, rays through the logs continue backwards/down into the firebox),
  so t008's hearth/mantel/wall measures should not move. Will verify with
  the full check run.
- Fonts on this machine: DejaVu Serif, Liberation Serif, Nimbus Roman,
  FreeSerif, Noto Serif, URW Bookman (no Palatino/P052). A serif stack will
  land on a Times-like face -- fine, no hand-drawing needed (verify in shot).
- Sway check math: forcing = S0*(base + H)*noise. With base=0.06, the cold
  (H~0.05) vs roaring (H~0.93) forcing ratio is ~9x; the check needs amp1 >
  3*amp0 + 0.001 after peak-hold envelopes over 40 s / 100 s windows.
  Pendulum L~0.5 m -> f0 ~0.7 Hz; forcing freqs 0.19/0.43/0.87/1.7 Hz.
- H after 3 fresh logs + 100 s: logs keep mass >= 0.7 (full output until
  0.6), target 0.95, H ~ 0.93 > 0.8 probe. OK.
- retire.json (t003 fieldstone measure) already written by the planner.

## Work log

- (start) Read AGENTS/DESIGN/approach/LESSONS/machine profile, cabin.js,
  light.js, heat.js, materials.js, checks. Decided layout above. Writing
  src/world/sign.js + config sign block + mouth-light shadow + cam=sign.
- (build 1) First build passed all three locked views + sampled regressions.
  Screenshots: sign and lettering fine, BUT the sign's shadow from the mouth
  light cut the breast above the mantel to the cool room fill (blue column) —
  too strong. A/B with mouth.castShadow=false confirmed the blue column was
  100% the shadow.
- (fix) Split the mouth light into a shadow-casting main + a shadowless warm
  fill of the same flicker/colour (CONFIG.light.mouthFillShare): elsewhere
  the two sum to the old single light; inside the shadow the fill remains so
  the breast dims warmly. Sweep: fill 0 = blue hole; 0.45/0.35 = shadow
  invisible at these dark levels (sRGB is very sensitive there); 0.15 with
  shadow.radius 4 (r187 point-PCF Vogel disk scales with radius) reads as a
  soft warm slab above the sign plus soft bands beside it. Chosen: 0.15/4.
- (looks) Rope hangers first rendered as plain brass rods; added a twisted
  hemp canvas texture (diagonal grooves, period 8 over 64 px so the u seam
  matches) with v repeat ~len/0.05.
- (verify) Full harness check PASS (sampled regressions, frame time ~3.5 ms
  at 1920x1200 incl. the second shadow cube). Draft probe scratch/
  t012-shadow-probe.json used to compare lit vs shadowed breast regions.
- (final) Split sign.js (415 lines) into sign.js + signtexture.js (canvas
  painting) to stay near the 400-line guideline; trimmed main.js comments to
  398 lines. `harness check --all` re-run on the final state: PASS, all 24
  views, frame times ~3.0-3.9 ms. changes.md written; LESSONS.md updated
  (point-shadow radius fact, draft-region measure requirement; pruned two
  stale/compressible entries so the file did not grow).