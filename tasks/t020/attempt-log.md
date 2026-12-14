# t020 attempt log (implement, attempt 1)

## Baseline (before changes)

- `harness check --view sill-default,sill-grown`: both regions FAIL.
  sill-default region (0.70,0.40)-(0.95,0.47): brightness 10 vs wall under
  9.5 (need +8). sill-grown: 16.6 vs 9 (need +10).
- Screenshot: below the window frame everything is dark log wall; no shelf
  reads. The sill boards/heap exist but receive only ambient+moonlight, the
  same as the wall, and their albedo is the same timber as everything else.

## Geometry facts (from the fixed camera, 1280x720)

- The sill top is seen almost edge-on (~3 px band); what reads is the sill
  FRONT face (fy ~0.42-0.47), the lip below it, and the heap's front face +
  top sliver (fy ~0.40-0.42). The check region R1 (fy 0.40-0.47) covers
  exactly that stack; the comparison area is log wall ~0.5 m lower.
- The mouth fire light reaches the wall below the window but NOT the sill
  front (rays to the sill front pass under the shelf), which is why both
  read the same ~10/255.

## Changes made

- window.js: sill boards + lip get their own lighter/warmer tinted timber
  (`sillMat`, color x2.0/1.62/1.22 over the timber map) plus a worn bright
  nose strip along the front top edge (`noseMat`, x2.9/2.4/1.85, proud of the
  front face). `board()` takes an optional material.
- window.js: two tight point lights on the shelf: `sill-skylight` (cool
  0xbdd0ee, above the sill in front of the glass, constant) and
  `sill-fire-bounce` (warm, in front of the sill face, intensity scaled by
  the fire-glow envelope in update()). CONFIG.light.sill holds the numbers.

## Tuning notes

1. First build (tinted sill mat + nose strip + sky/bounce lights, candela
   0.10/0.10): both regions pass (+17.7 and +29.3 over the wall) but the
   screenshots show a warm smear, no snow line: the dusting slab was buried
   inside the frame's bottom board (board spans z 0.012..0.128, y 1.31..1.47;
   a 1.5 cm heap at z<0.08 is inside it), and the wall behind the shelf
   showed through the "shelf" because nothing distinguished the faces.
2. Heap geometry: `createSillHeap` height 0.012+0.055*level -> 0.020+0.075*
   level so the room-facing face is a readable band from the fixed camera;
   `dusted.sill` 0.06 -> 0.12 so the opening dusting is that band, not a
   hairline. Lip board got a darker tint (shade line under the shelf).
3. The heap's z range moved from -0.02..0.30 to 0.10..0.32: from the fixed
   camera the frame's bottom edge hides all sill-top snow behind z~0.13, so
   the heap must sit on the exposed shelf in front of the frame (it
   overhangs the sill nose at full level). This is what made the snow line
   appear; region brightness went 30 -> 41 (default) as the white band
   entered the measure.
4. Bounce light tightened (range 1.5 -> 1.0, moved to hug the sill face) so
   the wall under the window stays ~10/255 while the shelf face reads lit;
   skylight 0.10 -> 0.13 candela for the cool end of the snow.
5. Final partial-view numbers: sill-default +31.2 over the wall (want 8),
   sill-grown +41.2 (want 10); wall under the window stays 9.4-10.
6. Crops for looking (not measuring): `convert <shot> -crop 460x160+840+250
   +repage -filter point -resize 300%` next to the shots dir; the shelf and
   the snow line are obvious there, and the snow reads warm-left/cool-right
   (fire bounce vs skylight), which is honest lighting, not a bug.

## End state

- `harness check --all`: RESULT: PASS (banked a8c4dcda2e). Frame times ~6 ms
  at 1920x1200 with the two extra point lights; every regression view passed.
- Close window views (t009-window-close, t011-snow-grows) checked by eye: the
  heap rests on the shelf, no floating or buried slab.
- LESSONS.md: nothing new worth recording (the buried-slab finding is
  scene geometry, recorded here instead).