# t012 plan: the "Merry Christmas" sign

- Add `src/world/sign.js`: a weathered plank on two short rope hangers, hung
  centred over the fireplace from the mantel/hook; "Merry Christmas" lettering
  (one or two lines, whichever is larger and legible) drawn at startup to a
  canvas texture in a generic serif stack, hand-distressed (paint wear, grain
  showing through); lit material that receives the fire light and casts a soft
  shadow from the fire light onto the wall/breast.
- Sway: damped pendulum with small noisy forcing scaled by H. New
  `window.__demo.signInfo()`: `{ exists, hangers, text, lines, texture: [w,h],
  materialType, castShadow, sway: { theta, amp } }`.
- New check-only camera preset `?cam=sign`: frames the plank with the breast
  above it so lettering, warm firelight and the wall shadow are reviewable.
- Retire t003's "stone breast reads as fieldstone": the sign now covers the
  middle of that kept region in the default view.
- Risks: the headless Chromium serif fallback may look wrong (design allows
  hand-drawn lettering); legibility at a little sign's size; the sway amplitude
  estimate must settle inside the checks' step budget.
- Result: sign centred over the fireplace in the default view; legible
  distressed lettering, warm-lit plank and a soft breast shadow up close;
  sway amplitude clearly larger once the fire roars.