import { CONFIG } from './config.js';

// ---------------------------------------------------------------------------
// The adaptive quality ladder (task t016, DESIGN.md §10). CONFIG.quality
// holds four tiers (0 = high ... 3 = low); each tier's knobs — bloom
// resolution scale, Jacobi pressure iterations, sim resolution, ember pool
// and shadow map size (0 = off) — are applied through the setters the
// modules expose. No tier ever touches the fire itself: the sim, flames,
// lights and fuel model run at every tier.
//
// `?quality=low|medium|high` forces one tier and turns the scaler off. The
// default, auto, starts at the top tier and measures the median of real rAF
// frame deltas: a delta that spans an external window.__demo.step() /
// ?warp= call is dropped, so harness hitches never move the median. When the
// median stays above CONFIG.quality.frameBudgetMs the ladder steps down one
// tier (cooldown between steps, fresh window each time — no oscillation),
// never steps back up, and never goes below the floor tier.
// ---------------------------------------------------------------------------

// The four internal tiers report as three names (tiers 1-2 are both "medium").
const TIER_NAMES = ['high', 'medium', 'medium', 'low'];
const FORCED_TIER = { high: 0, medium: 1, low: 3 };

const WINDOW = 90;         // clean deltas kept for the median
const MIN_SAMPLES = 30;    // clean samples before the ladder may move
const COOLDOWN = 30;       // clean frames between two ladder steps
const MAX_DELTA_MS = 500;  // beyond this: hidden tab, debugger, warp load ...

export function createQualityManager(query) {
  const raw = String(query.get('quality') || 'auto').toLowerCase();
  const forced = FORCED_TIER[raw] !== undefined ? raw : 'auto';

  let tierIndex = forced === 'auto' ? 0 : FORCED_TIER[forced];
  let onChange = null;       // assigned by main.js once every module exists
  let medianMs = 0;
  const samples = [];        // clean real-frame deltas, ms (newest last)
  let sinceStep = Infinity;  // clean frames since the last drop/hitch

  function medianOf(list) {
    const s = [...list].sort((a, b) => a - b);
    const n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }

  // Record one real frame delta (ms). `hitch` is true when the delta spans
  // an external step()/warp call: that frame's render cost is unmeasurable,
  // so it is dropped and the ladder cooldown restarts.
  function sample(deltaMs, hitch) {
    if (hitch) {
      sinceStep = 0;
      return;
    }
    if (forced !== 'auto') return; // a forced tier holds: the scaler is off
    if (!(deltaMs > 0) || deltaMs > MAX_DELTA_MS) return;
    sinceStep++;
    samples.push(deltaMs);
    if (samples.length > WINDOW) samples.shift();
    medianMs = medianOf(samples);
    if (samples.length >= MIN_SAMPLES && sinceStep >= COOLDOWN
        && medianMs > CONFIG.quality.frameBudgetMs
        && tierIndex < TIER_NAMES.length - 1) {
      tierIndex++;
      samples.length = 0;
      sinceStep = 0;
      medianMs = 0;
      if (onChange) onChange(tierIndex);
    }
  }

  function info() {
    return {
      tier: TIER_NAMES[tierIndex],
      tierIndex,
      forced, // 'auto' while the scaler runs, else the forced tier name
      autoScaler: forced === 'auto',
      medianMs: Math.round(medianMs * 100) / 100,
      budgetMs: CONFIG.quality.frameBudgetMs,
    };
  }

  return {
    get tier() { return tierIndex; },
    get name() { return TIER_NAMES[tierIndex]; },
    get forced() { return forced; },
    get medianMs() { return medianMs; },
    sample,
    info,
    setOnChange(fn) { onChange = fn; },
  };
}