# t019 changes

- The pale, straight-edged sheet at the firebox base was the front flame
  layer: it additively sampled the sim's log-surface emitter band (a flat
  horizontal band with a sharp top edge), washing the logs to a pale slab.
  Reworked in `src/fire/shaders/flamePlane.frag` + `src/fire/flames.js`: the
  front layer is dimmer (intensity 0.6 vs 2.9 back), warps across the whole
  grate band (new `uBaseWarp`), and its emission is thresholded by a
  warped-coordinate fbm (new `uTongue`) into dimmer, warped
  tongues with open gaps that part around the logs instead of a sheet. The
  back layer, the HDR blown-out core and bloom are untouched.
- The odd triangular fragment was depth occlusion, not a bad log end: the
  logs' +-0.045 rad yaw swings their ends forward to z ~0.345, through the
  front plane at z 0.32, so a yawed cap drew in front of the sheet. The front
  plane moved to frontZ-0.04 and the soot plane to frontZ-0.02, in front of
  all log geometry and behind the breast face; no log part pokes through a
  flame layer any more, and the end reads as part of the log.
- Screenshots: `base-default` and `base-hearth` show charred cylinder logs
  with glowing seams at the base, organic warped tongue edges over the log
  area, no straight horizontal boundary across the firebox base, and the
  core still blown out with bloom. In the `roaring` preset the pale band at
  the base is fresh uncharred bark under strong fire light (the fuel model's
  bark-to-char wear), not a sheet.
- No lighting, exposure, fog or other object's colour/size was touched; the
  fix is the front layer and the flame-plane depths only.