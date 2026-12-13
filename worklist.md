# Worklist

## t016: Adaptive quality and the frame budget

Estimate: 2 h
Depends on: t013, t015

Complete the adaptive-quality ladder of DESIGN.md §10 / discussion.md: with the full scene in place, an auto-scaler measures median frame time and steps quality down in order — lower bloom resolution, fewer Jacobi iterations, lower sim resolution (256x192 → 192x144 → 128x96), fewer ember particles, then smaller/off shadows — never dropping the fire; `?quality=low|medium|high` forces a tier. Defaults are set conservatively with margin (frame time varies several ms on this machine) so the steady state sits well under 16.7 ms at 1920x1200.

Done: probes report the active tier and it reacts to forced levels; a full-scene `frameTime` view at 1920x1200 passes with the fire at full strength.

## t017: Procedural audio

Estimate: 2.5 h
Depends on: t014

Add the fully procedural Web Audio of DESIGN.md §5.8 (stretch, late; cut or reduced if it endangers the visuals): a low-passed brown-noise roar whose level and brightness follow H and a slow modulation of flame brightness; crackles and pops as short band-passed noise bursts with fast decay and randomised pitch, rates scaling with H, pop sounds firing in the same substep as the visual spark bursts and panned to the burst; a hiss when a fresh log is added and while it catches; low thuds on log landing and heavier ones with crackle on collapse; faint muffled wind swelling with the gusts that push the snow; and, as the fire dies, only occasional soft ember ticks. The fire sits slightly left of centre; the AudioContext is created and started on the overlay-dismissing keypress with a ~2 s master fade-in, sound on by default; `M` mutes; the context suspends when the tab is hidden.

Done: probes show the audio graph running after a keypress, muted state toggling with M, and the roar level tracking H; sound is in sync with visual events (checked via shared event state).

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
