# t024 plan: framed photograph on the mantel

- Copy `scratch/ac_ct_mantel.jpg` to `src/assets/ac_ct.jpg` and import it as a
  data URL (harness inlines image imports); no network. Keep the original untouched.
- New `src/world/photo.js`: a small framed print standing on the mantel top just
  right of the sign (window side): frame (cabin timber or thin dark) around a
  photo plane, MeshStandardMaterial mid roughness, optional faint sheen; ~0.2 m
  tall; tilted a few degrees back against the breast; castShadow + receiveShadow;
  fully static (no PRNG, no sway).
- Expose `window.__demo.photoInfo()` = `{ exists, position: [x,y,z] (centre),
  width, leanDeg, castShadow, receiveShadow, materialType, texture: [w,h],
  image: [w,h] }` for the checks.
- Add check-only camera preset `?cam=photo`: framed on the mantel right of the
  sign so the photograph fills most of the frame, centred (like `cam=sign`).
- Risks: placement must clear the sign, the breast edge and the window; the
  bundled JPEG is the one owner-approved asset file; frame budget is negligible.
- Result at the default camera: a small framed portrait on the mantel right of
  the sign, leaning back, warm-lit with a soft shadow on the breast; sign,
  window and fire untouched; identical for every seed.