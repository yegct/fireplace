import { CONFIG } from '../config.js';

// ---------------------------------------------------------------------------
// The seeded event scheduler (task t007, DESIGN.md §5.4 "liveliness"): flare-
// ups (a short boost to fuel injection), gusts (a brief lateral push on the
// whole velocity field), pops (a burst of 3-20 sparks from a hot point on a
// log) and rare log shifts. Inter-arrival times are exponential draws from
// one seeded PRNG stream; every rate scales with the heat level H, so a dying
// fire pops less. Each fire counts itself for window.__demo.state().
// eventCount.
// ---------------------------------------------------------------------------

export function createEvents(rng, hooks = {}) {
  const E = CONFIG.fire.events;
  const G = CONFIG.sim.gust;
  let count = 0;
  let flareT = 0;
  let gustT = 0;
  const gust = { x: 0, y: 0 };
  // Initial delays (s): the first events land shortly after load.
  const timers = { flare: 2.5, gust: 5, pop: 1.5, shift: 25 };

  // Exponential inter-arrival time for a per-minute base rate scaled by H.
  function nextDelay(perMinute, H) {
    const perSecond = Math.max(0.02, perMinute * (0.12 + 0.88 * H)) / 60;
    return -Math.log(1 - rng.next()) / perSecond;
  }

  function step(dt, ctx) {
    const H = ctx.H;
    flareT = Math.max(0, flareT - dt);
    if (gustT > 0) {
      gustT -= dt;
      if (gustT <= 0) { gust.x = 0; gust.y = 0; }
    }
    for (const key of Object.keys(timers)) timers[key] -= dt;

    if (timers.flare <= 0) {
      timers.flare = nextDelay(E.flarePerMinute, H);
      flareT = E.flareSeconds;
      count++;
    }
    if (timers.gust <= 0) {
      timers.gust = nextDelay(E.gustPerMinute, H);
      gustT = G.seconds;
      gust.x = (rng.chance(0.5) ? 1 : -1) * G.strength * 30;
      gust.y = 0;
      count++;
    }
    if (timers.pop <= 0) {
      timers.pop = nextDelay(E.popPerMinute, H);
      const p = ctx.hotPoint();
      if (p) {
        if (hooks.onPop) hooks.onPop(p, rng.int(E.popSparks[0], E.popSparks[1]));
        count++;
      }
    }
    if (timers.shift <= 0) {
      timers.shift = nextDelay(E.logShiftPerMinute, H);
      const slot = ctx.shiftSlot();
      if (slot !== null && slot !== undefined) {
        if (hooks.onShift) hooks.onShift(slot);
        count++;
      }
    }
  }

  return {
    step,
    get count() { return count; },
    // Emitter strength multiplier while a flare-up lasts.
    get flareFactor() { return flareT > 0 ? E.flareBoost : 1; },
    get gustVec() { return gust; },
  };
}