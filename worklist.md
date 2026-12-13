# Worklist

## t018: Auto mode for indefinite burning

Estimate: 2 h
Depends on: none

A keyboard command (key `A`, free of the existing bindings) toggles "auto"
mode, in which the sim runs indefinitely with no user input: logs are added
at a random basis so the fire cycles through states — sometimes roaring with
three fresh logs, sometimes maintained at two or three logs, sometimes
burned down to the embers — but never sits at the ember state for more than
a couple of minutes of simulated time. A scheduler decides when to add the
next log (randomized delays and log counts within the cap of three), while
manual `Space`/`L` keeps working. Toggling auto off ends the scheduling; the
sim continues from exactly that state. A small state readout (auto on/off,
next add scheduled) on `window.__demo` for checks.

Done: probes show the auto flag toggling with `A`, an H/log-count timeline
over several simulated minutes staying off the ember floor (H above a low
bound between additions, logs added within the cap), and after toggling off
the timeline freezing its log state while the fire keeps burning down
naturally.
