# Showcase notes

One line per view in `showcase/views.json` (all seeded with `seed=42` for
repeatability).

- **opening** — the fixed-camera default composition at load: two burning
  logs, settled fire, snowy moonlit window, sign over the mantel, help panel
  dismissed.
- **help-overlay** — the page as it first opens, with the translucent
  controls panel in the lower-left corner (Space/L add log, A auto, F, M, D,
  H/Enter).
- **debug-overlay** — the debug panel (D): fps, sim time scale, H, snow
  coverage, sim resolution and per-log phase/mass over the live scene.
- **roaring** — three fresh logs at full strength (H near 1): tall flames
  filling the firebox, room flooded with warm light.
- **fire-close** — hearth-level close view of the roaring fire: flames
  licking around and in front of the logs, glowing char seams, rising
  embers.
- **burned-down** — the same opening fire five minutes in (`warp=300`):
  logs burned to coals, fire reduced to a low glow, frost starting on the
  window now that the fire no longer melts it.
- **cold-embers** — the fire out (`preset=cold`): a cold, blue moonlit cabin
  lit only by the never-zero ember glow and a few rising sparks.
- **snow-frost** — window close view after 150 s of accumulation
  (`warp=150`): patchy frost spreading over the glass while the night, moon
  and falling snow still show through, sill heap lit by the fire.
- **melt-runnels** — a heavy-snow window (`preset=snowy`) fed three logs:
  the roaring fire melts the panes from the centre outward, leaving frost
  borders, runnels and a warm-glowing sill.
- **sign-close** — close view of the hanging "Merry Christmas" plank:
  distressed lettering on wood, rope hangers, firelight and its soft shadow
  on the stone breast.