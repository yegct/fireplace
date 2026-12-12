import { CONFIG } from '../config.js';

// ---------------------------------------------------------------------------
// The whole-fire heat level H (task t007, DESIGN.md §5.4). A single smoothed
// 0..1 value for how hot the firebox is: its target is a concave, saturating
// map of the logs' combined output (fresh-log anchors 1 -> 0.35, 2 -> 0.65,
// 3 -> 0.95; coals and the coal bed contribute a little), and H eases toward
// it with a rise time constant of ~25 s and a slower fall of ~60 s (the stone
// holds heat). H drives the burn rate, the fire light, the haze, the sign's
// sway and the snow melt.
// ---------------------------------------------------------------------------

// Per-log emitter/heat output: ignition x phase scale x a mass factor (a
// half-burnt log puts out less). Shared with the emitters so what burns in
// the sim and what H measures are the same number.
export function logOutput(l) {
  const ps = CONFIG.fire.heat.phaseScale[l.phase] || 0;
  const mass = 0.55 + 0.45 * Math.min(1, l.mass / 0.6);
  return l.ignition * ps * mass;
}

export function createHeat() {
  const C = CONFIG.fire.heat;
  let H = 0;

  // Concave, saturating target: piecewise-linear through the fresh-log
  // anchors, never above the 3-log anchor, never below the ember floor.
  function targetFor(logs, bedGlow) {
    let s = C.bedShare * bedGlow;
    for (const l of logs) s += logOutput(l);
    let t;
    if (s < 1) t = s * C.anchors[0];
    else if (s < 2) t = C.anchors[0] + (s - 1) * (C.anchors[1] - C.anchors[0]);
    else if (s < 3) t = C.anchors[1] + (s - 2) * (C.anchors[2] - C.anchors[1]);
    else t = C.anchors[2];
    return Math.max(t, C.emberFloor);
  }

  function step(dt, logs, bedGlow) {
    const target = targetFor(logs, bedGlow);
    const tau = target > H ? C.riseTauSeconds : C.fallTauSeconds;
    H += (target - H) * (1 - Math.exp(-dt / tau));
  }

  return {
    step,
    targetFor,
    get H() { return H; },
    set(v) { H = v; },
  };
}