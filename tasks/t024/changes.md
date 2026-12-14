# t024 changes: framed photograph on the mantel

- New `src/world/photo.js`: the owner's photograph as a framed print standing
  on the mantel top just right of the sign (window side), leaning 12 deg back
  against the chimney breast. Dark timber rails (the sign's weathered-wood
  canvas, tinted) around a recessed print plane with a mid-roughness standard
  material, closed by a back board; casts and receives the fire's shadows;
  fully static (no PRNG, no sway).
- The prepared asset `scratch/ac_ct_mantel.jpg` was copied to
  `src/assets/ac_ct.jpg` (original untouched) and imported as a data URL —
  the one owner-approved bundled image; nothing loads from the network.
- `src/world/cabin.js` now exposes the mantel beam rect (`mantelWorld`: shelf
  height, extent, and the breast face it leans on) so the photo places itself
  on real geometry; `src/main.js` places it midway between the sign's right
  edge and the window (clamped to the beam), adds the check-only `?cam=photo`
  preset centred on the print, and exposes `window.__demo.photoInfo()`.
- Screenshots: at the default camera a small framed portrait stands on the
  mantel right of the sign, leaning back, warmly lit with a soft shadow on the
  breast; the sign, window and fire are unobstructed. `?cam=photo` shows the
  print filling the view with the two faces legible and warm; the seed-123
  close view is identical in placement and image. The wide warm/cool bands at
  the close view's top-left are the breast's magnified fieldstone mortar
  grooves (firelit vs moonlit groove walls), pre-existing scene look.
- Checks: all three t024 views pass (probes + regions); `harness check --all`
  passes with every regression view; frame times ~6 ms at 1920x1200.