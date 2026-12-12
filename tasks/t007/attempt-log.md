# t007 attempt log — Emitters, H, events, initial state

## Setup notes
- First attempt. Locked checks (`tasks/t007/checks.json`): `opening` (seed=42,
  keep+frameTime: 2 logs burning, ignition>=0.99, H in (0.5,0.8), meanFuel>0,
  meanSoot>0, log region textured, firebox warm R-B>=30), `roaring` (3 logs,
  H>0.8, soot>0, high flames textured, warm), `grows` (keep: dying preset +
  2 addLog + step 90 -> 3 logs, brightness up, H up >0.1), `dying` (step 240:
  H falls, brightness <0.85*b0, mass falls, region R-B>=15), `empty` (step 60:
  0 logs, H in (0,0.2), coalBed>0, meanTemp<0.05, grate not black), `events`
  (seed=42 step 90: eventCount > +2, fire still warm).
- retire.json retires t005-flames "the core is blown out bright" (grate strip
  now holds burning logs + coal bed).
- Kept views that must survive: t004 fire-glow/fire-live, t005 flames/
  flame-perf, t006 logs-burn/logs-fresh (logs-key too in --all). All open with
  the DEFAULT preset, which from now on carries two burning logs: logs-fresh
  addLog x3 still ends at 3 (2 open + 1 fits), logs-burn m1 ~2.6 > 2.0, so the
  regressions survive the new opening.
- Plan: emitters.frag (per-log surface splats: T + fuel, ignition/phase via
  CPU strength, 3-octave noise, contact bias at the log's bottom line) +
  combust.frag (fuel->T at smoothstep(T) rate, soot at mid-T tips) replace
  source.frag; heat.js (piecewise 0.35/0.65/0.95 anchors over summed log
  output, rise 25 s / fall 60 s); events.js (seeded flare/gust/pop/shift,
  rates*(0.12+0.88*H)); coalbed.js (mound + seam-texture glow, never-zero);
  logs.js (burn rate*(0.6+0.615*H), relight*(1+1.5*bedGlow), spent collapse
  + spark burst, emitter/hot-point data); sootPlane reads sim soot only;
  main.js presets + prewarm + warp, state().H/.eventCount/.coalBed,
  fireBrightness() = meanTemp readback.
- Preset maths vs checks: default 2 logs mass .85 ig 1, H init .65, prewarm 12
  -> after prewarm mass ~.81, H .65, target .65. roaring 3 logs mass 1 ig 1,
  H .92 -> >0.8 after step 2. dying 1 coaling log mass .2, H .14, bed .5:
  burns spent ~100 s, H falls to ~.03, brightness drains. empty 0 logs, H
  .12, bed .35 -> H ~.06 after 60 s, coalBed >0, field never lit (meanTemp<
  .05). grows: dying + 2 logs; the coaling log spends (~73 s) but STAYS in
  state().logs (phase spent) so length stays 3 — spent logs collapse into the
  bed visually but remain slot occupants.
- Risk noted in plan: emitter tuning must keep the default fire as bright as
  the kept t004/t005 views expect (they measured a constant 1.6 grate source);
  emitters now peak per log at CONFIG.sim.emitter.strength instead.

## Progress
- (session start) read AGENTS/approach/LESSONS/machine profile, t007
  plan+checks+retire, DESIGN §5.2/§5.4/§10, t004-t006 changes+logs, sim.js,
  flames.js, logs.js, cabin.js, config.js, prng.js, shaders. Startup was
  0.6 s with a 720-substep prewarm at t004, so longer prewarms are affordable.
- Writing config + shaders + sim changes now.
- First build: all `opening` probes/regions passed first try (H .65, meanFuel,
  meanSoot, frameTime 1.3 ms). Visual pass found the fire swallowed the logs
  and two artifacts; diagnosed by hiding objects (soot plane off: no change;
  logs.group off: band+wedge gone) and 2-3x crops:
  * fire too hot: emitter strength 1.55->1.0, maxTemp 2.0->1.45, contact
    0.9->0.55, convert 0.9->0.7 (flame was a wall to the lintel).
  * dark band over the logs = soot made AT the hot emitter surface: the tip
    mask now only spans T 0.22..1.0 (soot where rising fuel has cooled), so
    soot lives at the tips, not over the logs; uSootGain 1.2.
  * logs silhouetted/washed: char-seam emissive now H-scaled per phase
    (burning char*(1.6+1.8H), coaling 1.1+0.9H, spent dim ember), caps get a
    uniform ember floor; front flame layer rebalanced 1.55->1.05 with back
    2.6->2.9 (front must stay dimmer per flameInfo; the emitter band sits at
    log height now, so the old front intensity washed the logs out).
  * coal-bed mound/chunks: chunks got their own uniform-glow material (they
    read as black lumps against the flames), mound lowered below the flame
    core (a mound bump was the "dark wedge"; the remaining small wedge is the
    unlit left log end, same feature t006's reviewer saw and accepted).
  * spent collapse: tilt 0.32->0.10 and sink -0.10 so the remnant lies in the
    bed instead of a tilted girder; spent glow dimmed (0.30+0.45H) after the
    first version glowed like a neon lattice.
- All six t007 views PASS every probe/region (opening/roaring/grows/dying/
  empty/events), frameTime 1.3 ms; regressions t004 fire-glow/fire-live,
  t005 flames/flame-perf, t006 logs-burn/logs-fresh all pass unchanged.
- Screenshots judged: opening = two burning logs with licking tongues and soot
  at the tips; roaring bigger; dying = dim collapsed remnant + glowing coals +
  last red whisper at the bed; empty = cold room, faint never-zero ember glow.
- Front flame layer rebalanced (back 2.9 / front 1.05) after the logs read as
  washed-out slabs under the old 2.6/1.55 pair with emitters at log height;
  flameInfo still reports front < back and HDR back.
- Full `harness check` PASS (banked 74a9b2e133) and `harness check --all` PASS
  (banked c915864ca8): t007 views + all regressions, frameTime 1.3-1.5 ms.
- changes.md written; LESSONS.md gained the emissiveMap-multiplication and
  additive-wash facts (pruned the stale placeholder-blank lesson to stay at or
  under the previous length). No questions for the owner; no check disputes.