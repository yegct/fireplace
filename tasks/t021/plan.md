# t021 plan: Auto-mode status row in the debug overlay

Add one row to the debug panel (`src/ui/overlays.js`, fed from `src/main.js`'s
`overlays.updateDebug(...)` call) showing the auto-feeding state from data that
already exists in `state()`: `auto`, `autoNextAddIn`, `autoAdds`. Suggested
format from the task: "auto: on, next 12s, +2" while on, "auto: off" while
disabled — exact wording/colours/position are the implementer's, as long as the
row is one of the panel's normal rows and updates with the toggle.

Risks:
- The panel has a fixed height with `overflow: hidden`; a tenth row may clip or
  need the panel grown. The implementer decides; checks only sanity-check the
  panel corner is still drawn (t014's kept region still holds — no retirement).
- `updateDebug()` is throttled to ~10 Hz real time, so checks wait briefly
  after toggling before reading the row.

Checks: three views at the default camera, each opening the debug overlay
(D, D) and toggling auto with A:
- `auto-row-off` (keep): auto off — the row reads "off", no "on".
- `auto-row-on` (keep): auto on — the row reads "on" and carries a countdown
  digit.
- `auto-row-count`: auto on, stepped 180 s so the scheduler has added logs —
  the row carries the added-log count (standalone number equal to
  `state().autoAdds`).
The row text is read with `innerText` from the visible `#debug-overlay` (the
drawn text), located as the line containing "auto"; a region per view shows
the panel corner is drawn, not black/blown out. No frameTime (keeps the 16:9
stage geometry simple); nothing else about the overlay changes.