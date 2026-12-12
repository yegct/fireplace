# t006 changes — Logs and the fuel model

What changed:

- New `src/fire/logs.js`: the fuel model and log meshes. Three fixed grate
  slots (two bottom, staggered in x and slightly yawed so all three read from
  the fixed camera; one across the top). Each log is an irregular cylinder
  (fixed-seed 3-octave vertex noise, ±15%) whose radius shrinks to 60% as
  `mass` falls; per-log state `mass` (1→0 at a nominal ~5.5 min), `ignition`
  (0→1 over 25 s), `char`, `phase` (catching→burning→coaling below mass 0.25
  →spent). `addLog()`/Space/L place a log in the next free slot (bottom
  first, ignored when full); it drops in, bounces once to settle and throws a
  spark burst on landing. All animation runs off the fixed substep clock.
- New `src/fire/logtextures.js`: procedural bark (ridged noise wrapping
  seamlessly around u), blocky char-seam emissive map (jittered crack
  polylines with glowing cores) and end-grain cap map; the caps get their own
  material via the cylinder's material groups. Bark darkens to char and the
  seams glow, scaled by `char`, as the log burns.
- `src/world/cabin.js`: exposes `grateWorld` so the slots rest on the real
  grate. `src/main.js`: steps the fuel model in the fixed substep loop, adds
  the Space/L keydown, `__demo.addLog()` and `state().logs`.

What the screenshots show:

- `logs-fresh`: three bark logs resting in the firebox on the grate, flames
  licking around and in front of them.
- `logs-burn` (60 s later): the same logs darker, with irregular glowing char
  cracks over the bark — the bark→char transition mid-way.
- `logs-key`: the same stack placed with four Space presses (fourth refused).

Notes: the opening stays log-free (the §10 two-log state is t007); spark
bursts live ~0.6 s, so they are visible in real-time play, not in these
post-step screenshots. Frame time unchanged (1.3 ms at 1920x1200).