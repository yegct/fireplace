# t027 plan: Start in auto mode
Change: the auto feeder starts enabled — toggled on at the end of the load
block, after prewarm/warp so fast-forwards never run it — so at load
state().auto is true, autoNextAddIn a number, and the fire feeds itself via
the normal add path. A, Space/L, help, audio, timescale, opening state
unchanged.
Checks: auto-load (probes at load, no input), auto-cycle (dismiss help,
Space with auto on, A off/on), auto-feeds (180 s: scheduler adds with no
input); last two kept. retire.json inverts the t018/t021 views whose A-press
sequences toggle the other way (6 entries, 2 whole views).
Risk: kept views long enough for a scheduled add — t020 sill-grown, t023
settle (breaks outright if auto runs during ?warp=), t011 snow-grows —
exceed the retire caps; dispute with a retire.json if the run fails them.
The rest (t006/t007/t008/t015/t017/t022) are safe: slots full or too short.