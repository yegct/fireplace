# t007 plan: emitters, H, events, initial state
- sim.js: constant grate source replaced by log-surface emitters (fuel+T,
  ignition/phase, multi-scale noise, contact bias) and a combustion pass (fuel→T
  at an ignition rate, soot at the tips); soot plane reads the sim's soot channel.
- heat.js: H eases toward a concave 0.35/0.65/0.95 target (rise τ25 s, fall τ60 s);
  events.js: seeded flares/gusts/pops(3-20)/shifts, rates ∝ H; burn rate ∝ H;
  spent logs collapse into a persistent coal bed (glow ∝ H, never-zero shimmer).
- main.js: prewarm lands the §10 opening (two ignited logs, mass ≈0.8, H≈0.65);
  ?preset= and ?warp= become honest states. Probe surface for checks: state().H,
  .eventCount, .coalBed, fireBrightness(), simInfo().meanFuel/.meanSoot.

Risk: emitter tuning must keep the default fire as bright as kept views expect;
retires t005's one grate-strip measure (burning logs sit there now, by design).
Result: opens on a healthy two-log fire; feeding it grows it; a dying fire shrinks on its own; an empty grate keeps a faint never-zero glow.