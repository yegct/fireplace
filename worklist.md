# Worklist

## t026: Double the mantel photograph, from a higher-resolution source

Estimate: 2 h
Depends on: none

Replace the bundled mantel photo with a higher-resolution version of the
owner's photograph, and make the framed print about twice its current size in
each dimension.

Asset: from `scratch/ac_ct.jpg` (leave the `scratch/` originals untouched),
rotate 90 degrees clockwise to upright, crop to the same framing as
`scratch/ac_ct_mantel.jpg` — in the rotated 2316x3088 image the matching box
is (x, y, w, h) = (0, 100, 2230, 2379), verified against that file; confirm
visually side by side — then scale down to suit the doubled print: long side
about 1024 px (e.g. 960x1024, JPEG quality ~85, a few hundred KB at most so
the inlined data URL does not slow page load). Store as `src/assets/ac_ct.jpg`,
replacing the old 480x512 copy.

Size: double the print in `src/world/photo.js` (0.156 x 0.1664 m to about
0.312 x 0.333 m), frame border, depth and lean unchanged. The doubled frame
(outer ~0.35 x 0.37 m) fits the mantel shelf with room: ~0.21 m to the
shelf's right end, ~0.40 m clear of the sign, ~0.35 m to the window opening,
top at y ~2.23 m against the breast top at 2.9 m; still verify in rendered
views that nothing collides (sign sway and hooks, window frame, breast top).
Move the `?cam=photo` check preset from 0.46 m to about 0.85 m in front of
the frame centre so it again frames the whole frame at ~80% of view height.

Done when: at the default view the photograph reads as about twice its
previous size in each dimension, standing fully on the mantel and clear of
the sign and the window; the bundled texture is the new crop (probe reports
a long side of ~1000 px or more); `cam=photo` shows the whole doubled frame
with the faces legible; no console errors and the frame-time budget holds.