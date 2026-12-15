# t026 changes — doubled mantel photograph from a higher-resolution source

- `src/assets/ac_ct.jpg` regenerated from `scratch/ac_ct.jpg` (originals
  untouched): rotated 90° clockwise, cropped to the same framing as the old
  bundled copy (box (0,100,2230,2379) of the rotated 2316x3088 image,
  confirmed side by side), scaled to 960x1024, JPEG q85, 235 KB inlined.
- `src/world/photo.js`: print doubled, 0.156 x 0.1664 m to 0.312 x 0.3328 m
  (outer frame ~0.348 x 0.369 m); border, depth, lean and x placement
  unchanged; `photoInfo()` now also reports the outer `height`.
- `src/main.js`: `?cam=photo` preset moved from 0.46 m to 0.85 m in front of
  the frame centre, so the whole doubled frame again spans ~80% of the view
  height.

Screenshots should show:

- `photo-doubled` (default view): the portrait about twice its previous size
  in each dimension, standing fully on the mantel top right of the sign,
  clear of the sign, its sway and the window frame, top well below the breast
  top; the print carries the sharper high-resolution crop.
- `photo-frame` (`cam=photo`): the whole doubled frame in view with the two
  faces legible, frame, mantel and breast around it.
- t024's kept views still pass unchanged (object exists, stands and leans on
  the mantel, casts/receives shadow, static, textured).

`harness check` and `harness check --all` both end RESULT: PASS; frame time
~6 ms at 1920x1200.