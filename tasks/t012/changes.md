# t012: the "Merry Christmas" sign

- New `src/world/sign.js` + `src/world/signtexture.js`: a weathered plank
  (1.12 x 0.42 m) on two twisted-rope hangers from iron hooks on the breast
  above the mantel, centred over the firebox. "Merry" / "Christmas" on two
  lines in a generic serif stack, drawn to a 1024x384 canvas and
  hand-distressed (paint eroded with specks and grain streaks, grain re-laid
  over the face so it shows through). Plank is a MeshStandardMaterial that
  casts and receives shadows; ropes/hooks included.
- Sway: damped pendulum about the hook line plus a small twist, forced by
  smooth seeded noise scaled by (0.06 + H), so it sways slightly more as the
  fire roars. State reported by `window.__demo.signInfo()` (exists, hangers,
  text, lines, texture size, materialType, castShadow, sway.theta/amp).
- `src/fire/light.js` + config: the mouth fire light is split into a
  shadow-casting main and a shadowless warm fill (mouthFillShare 0.15,
  shadow radius 4). The sign's soft shadow therefore dims the breast warmly
  instead of cutting it to the cool room fill; the deep light keeps the
  log/grate shadows, and the mouth's extra log shadows fall inside the
  firebox. All earlier light measures unchanged (full regression pass).
- New check-only camera preset `?cam=sign`: close on the plank with the
  breast above it (lettering, firelight and wall shadow reviewable).
- Screenshots: sign-room / sign-sway show the sign centred over the
  fireplace with legible lettering; sign-close shows the distressed serif
  lettering, warm firelight on the plank and the soft shadow slab on the
  breast above and beside the sign; the sway probes show the amplitude
  growing with H (cold vs roaring).
- Retired (planner's retire.json): t003 "stone breast reads as fieldstone" —
  the sign now covers the middle of that kept region in the default view.