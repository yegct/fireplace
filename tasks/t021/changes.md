# t021 changes: auto-mode status row in the debug overlay

## What changed

- `src/ui/overlays.js`: added one row labelled `auto` to the debug panel
  (between the `sim` row and the `log1-3` rows). `updateDebug()` fills it:
  `on, next <N>s, +<adds>` while auto mode is enabled (N = the countdown to
  the next scheduled add, rounded up; adds = logs added since auto was last
  enabled), `off` while disabled. The panel height grew from 25% to 28% of
  the stage so the tenth row is not clipped by the fixed `overflow: hidden`
  box; nothing else about the overlay changed.
- `src/main.js`: the `overlays.updateDebug(...)` call now also passes
  `auto`, `autoNextAddIn` and `autoAdds` from the auto scheduler (the same
  data `state()` already exposes).

## What the screenshots show

- `auto-row-off` (kept): debug overlay open, auto toggled back off — the
  panel shows `auto off`, all other rows unchanged, panel corner drawn.
- `auto-row-on` (kept): auto on — the row reads `auto on, next <N>s, +0`.
- `auto-row-count`: auto on for 180 simulated seconds — the row carries the
  added-log count, e.g. `auto on, next 78s, +1`, matching
  `state().autoAdds`.

`harness check` and `harness check --all` both end in RESULT: PASS; frame
times unaffected (the row is DOM text, ~10 Hz).