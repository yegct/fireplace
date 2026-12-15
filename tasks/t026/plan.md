# Plan t026 — double the mantel photograph

- Asset: regenerate `src/assets/ac_ct.jpg` from `scratch/ac_ct.jpg`: rotate
  90° clockwise, crop (0, 100, 2230, 2379) of the rotated 2316x3088 image
  (same framing as `scratch/ac_ct_mantel.jpg`, confirm side by side), scale
  the long side to ~1024 px (e.g. 960x1024, JPEG q≈85, a few hundred KB),
  overwriting the bundled 480x512 copy; the `scratch/` originals stay.
- `src/world/photo.js`: double PHOTO_W/PHOTO_H (0.156 x 0.1664 → about
  0.312 x 0.333 m); border, depth, lean and x placement unchanged; report the
  outer frame `height` from `photoInfo()` so checks can probe the doubled size.
- `src/main.js`: move the `?cam=photo` preset from 0.46 m to about 0.85 m in
  front of the frame centre so the whole doubled frame sits at ~80% of view
  height again.
- Risks: the doubled frame (outer ~0.35 x 0.37 m) must stay clear of the sign
  and its sway, the window frame, the shelf's right end and the breast top —
  verify in rendered views; the frame centre rises ~8 cm, so t024's locked
  centre-y bound (2.25) must be checked against the real mantel height in the
  draft; the bigger inlined data URL must not slow page load.
- Result: the default view shows the portrait at about twice its size,
  standing fully on the mantel; `cam=photo` frames the whole doubled frame
  with the faces legible.