# Plan: t005 — Flame rendering

Replace t004's single debug glow plane with the DESIGN §5.3 flame rendering:
camera-facing planes in the firebox — a back plane at the logs' future position,
a front plane (dimmer, differently warped) so flames lick in front of the logs,
and a low-opacity normally-blended soot plane that darkens the upper tips and
fades up the flue. Fragment shaders sample the sim through an animated fbm
domain warp scaled by local velocity/temperature; temperature maps through a
blackbody LUT built at startup (deep red edges → orange → yellow → yellow-white,
faint blue-white at the hot base); flames are emissive, additive, HDR (>1).
Delete `src/fire/glow.js` and its flame.vert/frag. Expose
`window.__demo.flameInfo()` (layer list, per-layer blending/intensity, LUT size,
soot blending/opacity, placeholder-removed flag) so checks can probe the design
requirements. Risks: the extra firebox-sized passes vs the frame budget (a
frameTime view guards it); the sim's soot channel currently has no source
(t004 has no combustion pass), so the soot plane needs its own tip-driven soot
source. Result: textured licking flame shapes with a blown-out bright core and
dark soot above, clearly standing out from the stone around it.