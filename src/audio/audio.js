import { CONFIG } from '../config.js';
import { makeRng } from '../prng.js';

// ---------------------------------------------------------------------------
// The procedural audio graph (task t017, DESIGN.md §5.8). Everything is
// synthesized with Web Audio — no files, no network:
//
//   roar     looping brown noise -> low-pass -> gain, level and cutoff follow
//            H plus a slow modulation of the flame-brightness readback;
//   crackles short band-passed white-noise bursts, fast exponential decay,
//            randomised pitch/loudness, rate scaling with H (scheduled on the
//            sim clock so pops stay in sync with the visual events);
//   pops     the same burst, fired from the event scheduler's onPop hook —
//            the same substep as the visual spark burst — panned to the
//            burst's world x;
//   hiss     a sizzle when a fresh log is added plus a faint sustained sizzle
//            while a log is still catching;
//   thuds    a low sine knock when a log lands, a heavier one (with a
//            crackle) when a spent log collapses into the bed;
//   wind     faint muffled noise (band-passed, "through glass") whose gain
//            swells with the same gust vector that pushes the snow;
//   ticks    when no log is burning, only occasional soft ember ticks.
//
// Mix: the fire bus sits slightly left (CONFIG.audio.firePan); the master
// gain fades in over ~2 s when the audio starts. The AudioContext is created
// and started on the overlay-dismissing keypress (the user gesture); M mutes;
// the context suspends while the tab is hidden.
//
// The graph is probeable through window.__demo.audio() and the scheduler
// counts every triggered sound, so the checks work even where headless
// output stays silent. The module never touches the shared PRNG stream: it
// draws from its own stream derived from the seed, so event/sim determinism
// from earlier tasks is untouched.
// ---------------------------------------------------------------------------

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v) => clamp(v, 0, 1);

// A loopable noise buffer. Brown noise is white noise through a leaky
// integrator (the classic rumble); both are normalised to ~0.9 peak so the
// graph cannot clip. The loop seam is cross-faded so the roar never clicks.
function makeNoiseBuffer(ctx, seconds, brown, rng) {
  const len = Math.max(2, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  let peak = 1e-6;
  for (let i = 0; i < len; i++) {
    const w = rng.next() * 2 - 1;
    let v;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      v = last * 3.5;
    } else {
      v = w;
    }
    d[i] = v;
    const a = v < 0 ? -v : v;
    if (a > peak) peak = a;
  }
  const s = 0.9 / peak;
  for (let i = 0; i < len; i++) d[i] *= s;
  const fade = Math.min(len >> 2, Math.floor(ctx.sampleRate * 0.1));
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    const j = len - fade + i;
    d[j] = d[j] * (1 - k) + d[i] * k;
  }
  return buf;
}

export function createAudio({ seed = 0, firebox = null }) {
  const A = CONFIG.audio;
  // Its own stochastic stream: audio randomness must never shift the shared
  // PRNG that drives events, sim noise and sway (earlier tasks' determinism).
  const rng = makeRng((seed ^ 0x5f3759df) >>> 0);
  const panCenter = firebox ? (firebox.x0 + firebox.x1) / 2 : 0;

  let ctx = null;          // AudioContext, created on the first gesture
  let started = false;     // graph built and sources started
  let muted = A.mutedByDefault;
  let master = null;       // master gain (fade-in, mute)
  let fireOut = null;      // fire bus: StereoPanner at firePan, or master
  let roarGain = null, roarFilter = null;
  let hissGain = null;
  let windGain = null;
  let whiteBuf = null, brownBuf = null;

  // Probe state (independent of whether anything is audible).
  let roar = 0;            // 0..1 level derived from H, updated per substep
  let brightnessMod = 0;   // slow follower of the flame-brightness readback
  let gustLevel = 0;       // slow follower of |gust| (the snow-pushing gusts)
  let prevGust = 0;
  const counts = { crackle: 0, pop: 0, hiss: 0, thud: 0, tick: 0, wind: 0 };

  // Next-due timers in simulated seconds (the scheduler runs on the sim
  // clock, so sounds land in the same substep as their visual events).
  let crackleT = 1.5;
  let tickT = 4;

  // Pop/crackle pan: the fire sits at firePan; a burst is offset from there
  // by its world x relative to the firebox centre (panned to the burst).
  function panFor(x) {
    return clamp(A.firePan + (x - panCenter) / A.panSpread, -0.85, 0.85);
  }

  // ------------------------------------------------------------ graph build

  function buildGraph() {
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    fireOut = master;
    if (typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.value = A.firePan;
      pan.connect(master);
      fireOut = pan;
    }

    brownBuf = makeNoiseBuffer(ctx, 4, true, rng);
    whiteBuf = makeNoiseBuffer(ctx, 2, false, rng);

    // Roar: brown noise, low-passed; level and cutoff follow H (set per
    // substep in step()).
    const src = ctx.createBufferSource();
    src.buffer = brownBuf;
    src.loop = true;
    roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'lowpass';
    roarFilter.frequency.value = A.roarCutoffHz * 0.5;
    roarGain = ctx.createGain();
    roarGain.gain.value = 0;
    src.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(fireOut);
    src.start();

    // Sustained hiss while a log catches: white noise, high-passed.
    const hSrc = ctx.createBufferSource();
    hSrc.buffer = whiteBuf;
    hSrc.loop = true;
    const hHp = ctx.createBiquadFilter();
    hHp.type = 'highpass';
    hHp.frequency.value = 2800;
    hissGain = ctx.createGain();
    hissGain.gain.value = 0;
    hSrc.connect(hHp);
    hHp.connect(hissGain);
    hissGain.connect(fireOut);
    hSrc.start();

    // Wind: white noise band-passed low ("muffled, through glass"), faint;
    // not on the fire bus — it comes through the window side.
    const wSrc = ctx.createBufferSource();
    wSrc.buffer = whiteBuf;
    wSrc.loop = true;
    const wBp = ctx.createBiquadFilter();
    wBp.type = 'bandpass';
    wBp.frequency.value = 360;
    wBp.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wSrc.connect(wBp);
    wBp.connect(windGain);
    windGain.connect(master);
    wSrc.start();
  }

  // One-shot filtered noise burst (crackles, pops, ticks, the add-log
  // sizzle). `filter` is 'bandpass' (default) or 'highpass'; `pan` routes
  // through a fresh panner on the master (undefined = the fire bus).
  function burst({ freq, q = 2, dur = 0.05, gain = 0.1, filter = 'bandpass',
                   pan = null }) {
    if (!ctx || !whiteBuf) return;
    try {
      const t0 = ctx.currentTime + 0.02;
      const src = ctx.createBufferSource();
      src.buffer = whiteBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = filter;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.0004, gain), t0);
      g.gain.exponentialRampToValueAtTime(0.0004, t0 + dur);
      src.connect(f);
      f.connect(g);
      if (pan !== null && typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = clamp(pan, -1, 1);
        g.connect(p);
        p.connect(master);
      } else {
        g.connect(fireOut);
      }
      src.start(t0, rng.next() * Math.max(0.01, whiteBuf.duration - 0.4));
      src.stop(t0 + dur + 0.05);
    } catch { /* a suspended/closed context must never throw into the loop */ }
  }

  // Low knock for log landings/collapses (sine drop + soft low noise).
  function thump(heavy) {
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + 0.02;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f0 = heavy ? 50 : 66;
      osc.frequency.setValueAtTime(f0 * 1.7, t0);
      osc.frequency.exponentialRampToValueAtTime(f0, t0 + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(heavy ? 0.5 : 0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + (heavy ? 0.35 : 0.18));
      osc.connect(g);
      g.connect(fireOut);
      osc.start(t0);
      osc.stop(t0 + 0.45);
      burst({ freq: heavy ? 140 : 170, q: 1, dur: 0.07,
              gain: heavy ? 0.3 : 0.16 });
    } catch { /* as above */ }
  }

  // ------------------------------------------------------------ public API

  // The overlay-dismissing keypress (§5.8): create and start the context.
  // Idempotent — re-dismissing the overlay only resumes it.
  function start() {
    if (started) {
      if (ctx && ctx.state === 'suspended') {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      buildGraph();
      const t = ctx.currentTime;
      master.gain.setValueAtTime(0, t);
      master.gain.linearRampToValueAtTime(muted ? 0 : 1,
        t + A.masterFadeSeconds);
      started = true;
      const p = ctx.resume();
      if (p && p.catch) p.catch(() => {});
    } catch {
      ctx = null; // no Web Audio here: stay silent, state stays probeable
    }
  }

  function setMuted(m) {
    muted = !!m;
    if (!ctx || !master) return;
    try {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.04);
    } catch { /* as above */ }
  }

  // Per-substep update from main.js. c: { H, output, alive, catching, gust,
  // brightness }. Roar/level tracking runs always (it is probe state); sound
  // scheduling only once the graph has started (silent until the gesture).
  function step(dt, c) {
    const H = clamp01(c.H);
    const activity = clamp01(c.output / 1.6);
    const roarTarget = H * (0.12 + 0.88 * activity);
    roar += (roarTarget - roar) * (1 - Math.exp(-dt / A.roarTauSeconds));
    const bright = clamp01((c.brightness || 0) / A.brightnessRef);
    brightnessMod += (bright - brightnessMod)
      * (1 - Math.exp(-dt / A.brightnessTauSeconds));
    const gustTarget = clamp01(Math.abs(c.gust || 0) / A.gustRef);
    gustLevel += (gustTarget - gustLevel) * (1 - Math.exp(-dt / 0.4));
    if (started && gustTarget > 0.5 && Math.abs(prevGust) / A.gustRef <= 0.5) {
      counts.wind++; // a new gust begins swelling the wind
    }
    prevGust = c.gust || 0;

    if (!started || !ctx) return;
    try {
      const t = ctx.currentTime;
      // Roar: level and brightness (cutoff) follow H and the flame readback.
      roarGain.gain.setTargetAtTime(
        A.roarLevel * roar * (0.8 + 0.35 * brightnessMod), t, 0.08);
      roarFilter.frequency.setTargetAtTime(
        A.roarCutoffHz * (0.35 + 1.65 * roar), t, 0.2);
      // A little extra sizzle while a fresh log is still catching.
      hissGain.gain.setTargetAtTime(
        c.catching > 0 ? A.hissCatchLevel : 0, t, 0.15);
      // Muffled wind swelling with the gusts that push the snow.
      windGain.gain.setTargetAtTime(
        A.windBase + A.windGustGain * gustLevel, t, 0.2);
    } catch { /* as above */ }

    // Crackles: rate scales with H; they space out as the fire dies.
    if (activity > 0.05 && H > 0.04) {
      crackleT -= dt;
      if (crackleT <= 0) {
        const perMinute =
          Math.max(0.02, A.cracklePerMinute * (0.12 + 0.88 * H)) / 60;
        crackleT = -Math.log(1 - rng.next()) / perMinute;
        counts.crackle++;
        burst({
          freq: rng.range(900, 4200),
          q: rng.range(1.5, 5),
          dur: rng.range(0.02, 0.07),
          gain: rng.range(0.05, 0.16) * (0.5 + 0.5 * roar),
          pan: A.firePan + rng.range(-0.12, 0.12),
        });
      }
    }
    // Dying fire: with no log burning, only occasional soft ember ticks.
    if (c.alive === 0) {
      tickT -= dt;
      if (tickT <= 0) {
        tickT = rng.range(A.tickMinSeconds, A.tickMaxSeconds);
        counts.tick++;
        burst({
          freq: rng.range(2400, 5600),
          q: rng.range(5, 9),
          dur: rng.range(0.012, 0.025),
          gain: rng.range(0.03, 0.06),
          pan: A.firePan,
        });
      }
    }
  }

  // ---- event hooks (all fire in the same substep as their visual event)

  // A pop: the event scheduler's onPop, the same substep as the spark burst,
  // panned to the burst's world x.
  function pop(worldX) {
    counts.pop++;
    burst({
      freq: rng.range(420, 1600),
      q: rng.range(1.2, 3),
      dur: rng.range(0.06, 0.14),
      gain: rng.range(0.25, 0.45),
      pan: panFor(worldX),
    });
  }

  // A fresh log goes on: the brief sizzle (plus the sustained catching hiss).
  function hiss() {
    counts.hiss++;
    burst({
      freq: rng.range(2800, 3800),
      filter: 'highpass',
      dur: rng.range(0.5, 0.9),
      gain: rng.range(0.10, 0.16),
    });
  }

  // A log lands on the grate.
  function thud() {
    counts.thud++;
    thump(false);
  }

  // A spent log collapses into the coal bed: heavier thud + a crackle.
  function collapse() {
    counts.thud++;
    thump(true);
    counts.crackle++;
    burst({
      freq: rng.range(1000, 2400),
      q: rng.range(1.5, 4),
      dur: rng.range(0.2, 0.35),
      gain: 0.15,
      pan: A.firePan,
    });
  }

  // Hidden tab: suspend the context (§5.8); visible again: resume.
  function onVisibility() {
    if (!ctx || !started) return;
    try {
      const p = document.hidden ? ctx.suspend() : ctx.resume();
      if (p && p.catch) p.catch(() => {});
    } catch { /* as above */ }
  }
  document.addEventListener('visibilitychange', onVisibility);

  function info() {
    return {
      running: started && !!ctx,
      muted,
      roar,
      pan: A.firePan,
      counts: { ...counts },
    };
  }

  return { start, setMuted, step, pop, hiss, thud, collapse, info };
}