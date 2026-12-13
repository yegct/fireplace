# t018 plan: Auto mode for indefinite burning

- `A` (free of the existing bindings) toggles auto mode in the key router.
  While on, a scheduler adds logs on randomized delays within the three-slot
  cap, so the fire cycles roaring / maintained / burned-down but never sits at
  the ember state for more than ~2 min of simulated time. Manual `Space`/`L`
  keeps working; toggling off ends the scheduling and the sim continues from
  exactly that state. Scheduler randomness comes from the seeded PRNG.
- Checks read: `state().auto` (bool), `state().autoNextAddIn` (seconds until
  the next scheduled add, `null` when auto is off), `state().autoAdds` (logs
  the scheduler has added since auto was last turned on).
- Checks: `A` toggles the flag and adds no log itself; `Space` still adds a
  log while auto is on; an 8-minute sampled H/log-count timeline (seed=7)
  stays within the cap, shows at least one scheduler add, and keeps H off the
  ember floor most of the time with no long log-less spell; after toggling
  off, no further scheduled adds while the logs keep burning down.
- Risk: none visual (CPU scheduler only, no frame-time cost); the long
  timeline view re-runs ~8 simulated minutes per check, which the warp/step
  machinery already handles.
- Result looks like: no change at rest; with auto on the fire feeds itself
  indefinitely and the readout above reports the schedule.
