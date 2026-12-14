# t023 plan: top log settles into a freed bottom slot

- In `src/fire/logs.js`: when a lower slot empties (a spent log has collapsed
  and left the grate) while a surviving log sits above it, re-slot that log
  into the first free bottom slot and set its `restY` to that slot's height,
  reusing the existing dropping/settle machinery and its landing spark burst
  (and thud). Mass, ignition, phase and char are untouched.
- Check surface: add per-log `y` (current height) to `state().logs`, and a
  `window.__demo.slotInfo()` returning the three slot rest positions, so the
  checks can verify "rests on the grate" without hard-coded world constants.
- Checks (one kept view, `cam=hearth` close-up): load `?preset=default&warp=`
  with both preset logs nearly spent, add a third log (top slot), step through
  the burn; probes: only the survivor remains, it is in a bottom slot at that
  slot's rest height, still unspent and burning; then another added log takes
  the other free bottom slot. Regions: the grate-height band is drawn warm and
  textured, flames still rise above it.
- Risk: the warp must land after both preset logs are nearly spent but before
  the survivor would burn out. The burn timeline is position-independent
  (`logOutput` uses mass/phase/ignition only), identical across builds and
  seeds; the draft check calibrates the warp value from actual masses.
- Result: after both bottom logs are spent the top log visibly drops to the
  grate with the existing settle and spark burst, rests there, the fire keeps
  burning, and slots still cycle for later logs.