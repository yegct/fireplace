# t018 changes (attempt 2)

- `A` toggles auto mode (new help-overlay row). While on, a scheduler
  (src/fire/auto.js, on the seeded PRNG and the normal add path, so hiss and
  landing thuds come along) adds logs on randomized delays and counts within
  the three-slot cap, keyed to the fire's state at scheduling time, with a cap
  so the ember state never lasts long; manual `Space`/`L` keep working;
  toggling off ends the scheduling and the sim continues from that state.
- Spent logs now collapse into the coal bed and leave the grate, freeing their
  slot (DESIGN.md §9 "logs leave by burning", §5.4) — required for indefinite
  burning. This is why t007-grows' old `logs.length === 3` probe no longer
  holds: the judge's attempt-1 ruling (dispute-1.md) agreed the measure must
  be retired, but its retire.json was rejected as malformed (reason over the
  400-character limit), so a fresh dispute (tasks/t018/check-dispute.md) asks
  for the retirement with a compliant reason.
- `state()` reports `auto`, `autoNextAddIn` (seconds to the next scheduled add,
  null while off) and `autoAdds` for checks.
- Screenshots: auto-toggle and auto-off show a healthy fire in the firebox;
  auto-burn (8 simulated minutes of auto mode, seed=7) shows a vigorous fed
  fire with the hearth still drawn; t007-grows shows the bright, textured fed
  fire with two logs on the grate (its growth regions green).
- Status: every view passes except that one t007-grows count probe, which no
  design-faithful fuel model can satisfy; implementation left in src/ per the
  dispute rule.