about: t018
The debug overlay should show the auto-mode status. Today it shows fps,
timescale, H, snow, sim resolution and the log rows only; auto mode is
mentioned nowhere except the help overlay's static key list, so the user
cannot see from the debug overlay whether auto feeding is on.

Add a row to the debug panel (src/ui/overlays.js updateDebug(), fed from
src/main.js) showing the auto state: on/off, and — the data already exists
in state() via fire/auto.js — the countdown to the next scheduled log
(addLog via autoNextAddIn, null while off) and how many logs the scheduler
has added since auto was last enabled (autoAdds). Suggested format, e.g.
"auto: on, next 12s, +2" and "auto: off" when disabled.