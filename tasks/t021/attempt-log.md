# t021 attempt log

## Attempt 1 (this session)

- Straightforward: added an `auto` drow to `overlays.js` and fed
  `auto.enabled`/`auto.nextAddIn`/`auto.adds` from main.js's updateDebug call.
- Grew the debug panel height 25% -> 28% so the new (tenth) row is not
  clipped; with three log rows visible everything still fits (checked in the
  auto-row-count screenshot).
- First `harness check --view auto-row` run passed all three views; the full
  check and `--all` passed on the first try too (RESULT: PASS, ~23 min).
- Row format: `auto on, next 117s, +0` / `auto off`; reads cleanly in
  innerText and satisfies the locked probes.