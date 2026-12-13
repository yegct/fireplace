# t019 plan: fix the flat sheet at the firebox base

What changes:

- The front flame layer renders as a pale, straight-edged sheet over the logs
  (a quad-extent / mask edge, not flame behaviour) and washes them out. Rework
  the front layer so it reads as dimmer, domain-warped tongues that part around
  the logs: stronger warp, emission broken up by the warped sim (no flat
  quad-scale alpha), no straight geometric edge anywhere. If the straight edge
  turns out to come from another pass (soot/haze mask), fix that instead — the
  implementer finds the real source.
- Restore log readability at the base: bottom logs must read as charred
  cylinders (bark→char silhouette, glowing seams), not a flat slab; fix the odd
  triangular fragment (mis-shaded log end, likely a cap) so it reads as part of
  a log.
- Keep the HDR blown-out core and bloom; the fix is not dimming the fire.

Risk: over-dimming the front layer could weaken the kept fire-glow views
(firebox must stay warm and bright); the sheet's true source may not be the
front plane.

Result: default view at 100% shows organic warped flame edges over the log
area, charred log cylinders with glowing seams at the base, core still
blown out.