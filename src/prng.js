// Seeded PRNG (mulberry32). One stream for everything stochastic: sim noise
// offsets, event scheduling, snow noise, sign sway. Never layout or textures
// (those stay fixed, per discussion.md).

// Default seed is random per load; ?seed=N reproduces a run.
export function resolveSeed(searchParams) {
  const raw = searchParams ? searchParams.get('seed') : null;
  if (raw !== null && raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return n >>> 0;
  }
  // Random default: 32 bits from Math.random, forced into uint32 range.
  return (Math.random() * 0x100000000) >>> 0;
}

// mulberry32: returns a function producing floats in [0, 1).
export function makePRNG(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

// Convenience helpers built on a mulberry32 stream.
export function makeRng(seed) {
  const next = makePRNG(seed);
  return {
    next,
    // Uniform float in [min, max).
    range(min, max) { return min + (max - min) * next(); },
    // Uniform integer in [min, max] inclusive.
    int(min, max) { return Math.floor(min + (max - min + 1) * next()); },
    // True with probability p.
    chance(p) { return next() < p; },
  };
}