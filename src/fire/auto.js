import { CONFIG } from '../config.js';

// ---------------------------------------------------------------------------
// Auto mode (task t018): the scheduler that keeps the fire burning
// indefinitely. While enabled it adds logs on randomized delays — and
// randomized counts within the three-slot cap — so the fire cycles roaring /
// maintained / burned-down, but never sits at the ember state for long: once
// no live log is left, the next add is scheduled within
// CONFIG.fire.auto.emberCapSeconds. Manual Space/L adds keep working
// alongside; the scheduler only ever uses the normal add path. Randomness
// comes from the seeded PRNG stream. Toggling off ends the scheduling and the
// sim continues from exactly that state (nothing is cancelled or reset).
// Since t027 the feeder starts enabled: main.js toggles it on at the end of
// the load block (after prewarm/warp), as if A had been pressed once.
// ---------------------------------------------------------------------------

export function createAutoFeeder(rng, hooks) {
  const A = CONFIG.fire.auto;
  let enabled = false;
  let adds = 0;     // logs the scheduler has added since it was last enabled
  let timer = null; // seconds until the next add attempt; null while off

  function pick(range) { return rng.range(range[0], range[1]); }

  // The delay for the next add, keyed to the fire's state right now: a fire
  // down to embers is fed again quickly, a full fire waits for burn-down.
  function nextDelay(st) {
    if (st.live === 0 || st.mass < 0.3) return pick(A.refuelDelay);
    if (st.live <= 2) return pick(A.maintainDelay);
    return pick(A.fullDelay);
  }

  // One scheduling event: add up to maxPerAdd logs through the normal add
  // path (hiss + landing thud included), or try again soon if every slot is
  // still occupied (burning, or a spent log still collapsing into the bed).
  function attemptAdd() {
    const st = hooks.fuelState();
    const free = Math.max(0, CONFIG.fire.maxLogs - st.count);
    if (free === 0) {
      timer = pick(A.retryDelay);
      return;
    }
    const k = Math.min(A.maxPerAdd, free, rng.int(1, A.maxPerAdd));
    let landed = 0;
    for (let i = 0; i < k; i++) if (hooks.addLog()) landed++;
    adds += landed;
    timer = nextDelay(hooks.fuelState());
  }

  function step(dt) {
    if (!enabled) return;
    timer -= dt;
    // The ember state stays brief: with no live log the next add is never
    // more than the cap away, whatever the state-based delay drew.
    if (hooks.fuelState().live === 0 && timer > A.emberCapSeconds) {
      timer = A.emberCapSeconds;
    }
    if (timer <= 0) attemptAdd();
  }

  return {
    step,
    get enabled() { return enabled; },
    get adds() { return adds; },
    // Seconds until the next scheduled add; null while auto is off.
    get nextAddIn() { return enabled ? Math.max(0, timer) : null; },
    toggle() {
      enabled = !enabled;
      if (enabled) {
        adds = 0; // counted since the last time auto was turned on
        timer = nextDelay(hooks.fuelState());
      } else {
        timer = null; // scheduling ends; the sim continues from this state
      }
      return enabled;
    },
  };
}