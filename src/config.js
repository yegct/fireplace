// The one CONFIG object: every tunable from DESIGN.md §10 and the numbers the
// design quotes (burn times, H time constants, melt threshold, snow rates,
// simulation parameters, light intensities). Most entries are unused by the
// current task; they live here so every later task reads from one place.

export const CONFIG = {
  stage: {
    aspect: 16 / 9,        // fixed design aspect; letterboxed at other ratios
    wallColor: 0x33251a,   // dark warm cabin wall; also the letterbox bar colour
    maxPixelRatio: 2,
  },

  time: {
    step: 1 / 60,          // fixed simulation timestep (§10)
    maxSubStepsPerFrame: 8, // cap so a stalled tab doesn't spiral (§10)
    maxDeltaSeconds: 0.25, // real-time delta clamp (hidden tab, §10)
    warpStep: 1 / 15,      // coarse substep for the ?warp= fast-forward
    prewarmSeconds: 12,    // startup prewarm so frame one matches the §10 state
  },

  quality: {
    // Tiers 0 (high) .. 3 (low). The auto ladder steps down in this order
    // (§10): bloom quality, Jacobi iterations, sim resolution, embers, shadows.
    tier: 'auto', // 'auto' | 'low' | 'medium' | 'high'
    frameBudgetMs: 16.7,
    bloomScale: [1.0, 0.75, 0.5, 0.5],
    jacobiIterations: [20, 16, 12, 8],
    simResolution: [[256, 192], [256, 192], [192, 144], [128, 96]],
    emberCount: [1200, 800, 500, 250],
    shadowMapSize: [1024, 1024, 512, 0], // 0 = shadows off
  },

  // Fire fluid sim (DESIGN.md §5.2). Velocities are in grid cells/second on the
  // 256x192 domain; temperature is a dimensionless 0..~1.5. These constants are
  // tuned so a grate-fed plume rises, curls and fades within the firebox.
  sim: {
    jacobiIterations: 20,       // pressure projection iterations (§5.2)
    macCormack: false,          // MacCormack correction; see tasks/t004/attempt-log.md
    macAmount: 0.03,            // strength of the (limited) anti-diffusion correction
    curlNoiseFallback: false,   // true only if the solve can't be afforded
    buoyancy: 60,               // upward acceleration per unit temperature
    drag: 1.0,                  // linear resistance (1/sec) -> terminal rise
    maxSpeed: 160,              // velocity clamp (cells/sec)
    ambientTemperature: 0.0,
    cooling: 0.5,               // superlinear (radiation-like, T^2) cooling scale
    vorticity: 5.0,             // vorticity confinement strength
    turbulence: { strength: 10, scale: 4.0, evolveHz: 0.15 },
    draft: { strength: 10, wanderHz: 0.05 },     // slow global sway
    gust: { strength: 0.5, seconds: 1.2, perMinute: 1.5 },
    sourceStrength: 1.6,        // grate peak temperature injected
    sourceFlicker: 0.5,         // 0..1 temporal flicker of the source
  },

  fire: {
    maxLogs: 3,
    logDurationSeconds: 330,    // nominal log life at normal heat (~5-6 min)
    ignitionSeconds: 25,        // ignition 0 -> 1 after placement (~20-30 s)
    coalMass: 0.25,             // below this mass the log is coaling
    radiusShrink: 0.6,          // burned-down radius as a fraction of fresh
    heat: {
      anchors: [0.35, 0.65, 0.95], // H target for 1, 2, 3 fresh logs (§5.4)
      coalContribution: 0.04,      // each coal adds a little
      riseTauSeconds: 25,
      fallTauSeconds: 60,
    },
    initial: { logs: 2, mass: 0.8, heat: 0.65 }, // §10 opening state
    events: {
      flarePerMinute: 6, flareBoost: 1.6, flareSeconds: 1.5,
      gustPerMinute: 1.5,
      popPerMinute: 20, popSparks: [3, 20],
      logShiftPerMinute: 1,
    },
    embers: {
      count: 1200,
      coolSeconds: 4,
      twinkleHz: 6,
      riseSpeed: 0.6,
    },
  },

  light: {
    fireIntensity: 2.2,          // firebox point light, scaled by H (§5.6)
    fireColorHot: 0xffd9a0,      // yellower when hotter
    fireColorCool: 0xff8a3c,
    flickerOctaves: 3,
    ambientIntensity: 0.12,      // cool fill so the room never goes black
    ambientColor: 0x2a3a55,
    moonlightIntensity: 0.35,
  },

  snow: {
    coverageResolution: 512,     // snow coverage map over glass/sill (§7)
    accumulateRate: 0.02,        // coverage units per second, no melting
    sillHeapRate: 0.015,
    frostSpreadRate: 0.01,       // inward spread from pane corners/edges
    meltThreshold: 0.85,         // H_melt: only a roaring fire melts (§7)
    meltRate: 0.08,
    layers: 3,                   // parallax flake depths (far, middle, near)
    flakesPerLayer: [200, 150, 100],
    wind: { wanderHz: 0.07, gustShare: 0.6 },
  },

  bloom: {
    threshold: 1.0,
    intensity: 0.6,
    radius: 4,
    mips: 5,
  },

  post: {
    vignette: 0.25,
    grain: 0.02,
    hazeStrength: 0.004,   // heat-haze refraction above the flames (§5.3)
    dither: 0.004,
  },

  audio: {
    masterFadeSeconds: 2,  // gain fade-in on start (§5.8)
    mutedByDefault: false,
    firePan: -0.15,        // fire sits slightly left of centre
    roarCutoffHz: 400,
    roarLevel: 0.5,
  },
};