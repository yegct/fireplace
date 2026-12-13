# t008 changes: the fire as a light source

- New `src/fire/light.js`: two warm point lights in the firebox. The deep
  one sits low behind the logs and casts the PCF shadow map (logs and
  grate throw their shadows through the opening onto the firebox floor and
  the hearth); the mouth one sits at the opening, because a light behind a
  vertical face cannot light that face — it carries the warm light onto the
  mantel front, the stone surround, the hearth and out into the room.
- Intensity = low-frequency readback of the downsampled flame target (the
  sim's 64x48 stats readback, the same value `fireBrightness()` reports)
  times a four-octave flicker, scaled by H; colour runs pale amber (dying)
  to deep gold (roaring). The readback is throttled to every 0.2 s of
  simulated time, so a long `step()` costs one GPU sync, not thousands.
- The cabin's placeholder rig (front point light + hemisphere + moon
  directional) is removed from `cabin.js`; in its place the rig above plus
  a weak cool ambient and a cool moonlight fill from the window side.
- Shadow flags: logs and grate cast; walls, breast, hearth, mantel, floor
  and firebox interior receive. The chimney breast deliberately does not
  cast, so the firebox lights can reach the walls beside it.
- New `?cam=hearth` camera preset: low in front of the hearth looking into
  the firebox, where the log shadows on the hearth are reviewable.
- `window.__demo.lightInfo()` reports fireIntensity, fireColor (working
  components), ambientIntensity, shadowEnabled, logsCastShadow and
  surfacesReceiveShadow (plus tuning extras); `__demo.shadowDebug()`
  raycasts the deep light's shadow rays for debugging.
- Screenshots: the default and roaring views show warm flickering light on
  breast, mantel and hearth with a warm tint on the log walls and the
  corners dark at low H, and the cold blue window; hearth-close shows the
  log-shadowed band across the hearth; the empty preset shows the cold
  moonlit room in which the window reads brighter than the room.