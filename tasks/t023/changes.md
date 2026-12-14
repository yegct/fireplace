# t023 changes: top log settles into a freed bottom slot

- `src/fire/logs.js`: after the spent-log removal loop, a surviving log with
  no slot strictly below it still occupied (the two bottom slots rest on the
  grate and never float; collapsing/spent logs are excluded) is re-slotted
  into the lowest free slot: slot, x, z, yaw and restY change while mass,
  ignition, phase and char stay. The existing drop physics take over
  (`dropping`, `landed = false`, `vy = 0`), so the log falls into the freed
  slot and lands with the usual settle bounce, spark burst and thud.
- A per-substep ease moves the mesh's x/z/yaw toward its slot while it falls,
  so the re-slotted log slides across instead of jumping (no-op for logs
  already in place).
- Check surface: `state().logs[i].y` (current axis-centre height) and
  `window.__demo.slotInfo()` (the three slot rest positions) added.

Screenshots (`settle`, kept, `cam=hearth`): after warp=205 the two preset
logs are near spent; the added log takes the top slot; ~130 s later both
bottom logs have burned out and the survivor rests in a bottom slot at that
slot's rest height (probe |y - slotY| < 0.02), still burning, fire and H
still up, and a later Space takes the other free bottom slot (slots 0,1).
The grate band is warm and textured, flames rise above it. Scratch draft
views (mid-fall / just-after-landing) show the log above the coal bed on its
way down and landed on the grate, confirming the drop and its landing moment.