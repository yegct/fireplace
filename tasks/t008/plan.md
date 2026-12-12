# t008 plan: the fire as a light source

- Replace cabin.js's placeholder rig (front-of-hearth point light, hemisphere,
  moon directional) with `src/fire/light.js`: one or two warm point lights in
  the firebox whose intensity is a low-frequency readback of a downsampled
  flame target times multi-octave flicker, scaled by H and yellower when
  hotter; PCF shadow maps so logs/grate cast dancing shadows on hearth,
  surround, wall and floor; a weak cool ambient/moonlight fill from the
  window side so the room never goes black; the window's outdoor fill stays
  cool and is not lit by the fire.
- Expose `lightInfo()` on `window.__demo`: `{ fireIntensity, fireColor
  ([r,g,b] working components), ambientIntensity, shadowEnabled,
  logsCastShadow, surfacesReceiveShadow }` — the locked checks read exactly
  these fields. Add a `?cam=hearth` camera preset (low, in front of the
  hearth, looking at the firebox) so the log shadows are reviewable up close.
- Risks: dropping the placeholder darkens the log wall, but t003's kept wall
  texture / "lit, not black" measures and DESIGN §6 ("the wall visibly
  responds") require the wall to stay firelit — the fire light must spill
  enough onto the shell; shadow-map cost against the 16.7 ms budget (the
  frameTime view runs at three logs); shadow acne on the thin grate bars.
- Result: warm flickering light on breast, mantel, hearth and walls with
  log shadows dancing on the hearth, a cold blue window, a room that never
  goes black, and light intensity that rises (and yellows) with H.