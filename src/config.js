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
    // Log-surface emitters (§5.2 step 2 / §5.4): each log injects its hot
    // surface temperature and fuel vapour along its upper/side surfaces.
    emitter: {
      strength: 1.0,           // peak temperature a full-output log injects
      fuel: 0.42,              // fuel vapour as a fraction of that peak
      contact: 0.55,           // extra output where the log touches/crosses
      maxTemp: 1.45,           // injection clamp
    },
    // Combustion (§5.2 step 3): fuel -> temperature at an ignition-dependent
    // rate, soot produced where combustion is incomplete (the flame tips).
    combustion: {
      rate: 3.0,               // fuel consumed per second per unit heat
      convert: 0.7,            // temperature gained per unit fuel burned
      soot: 0.10,              // soot produced per unit fuel burned
      igLo: 0.10, igHi: 0.40,  // ignition window: fuel burns above igLo
    },
  },

  fire: {
    maxLogs: 3,
    logDurationSeconds: 330,    // nominal log life at normal heat (~5-6 min)
    ignitionSeconds: 25,        // ignition 0 -> 1 after placement (~20-30 s)
    coalMass: 0.25,             // below this mass the log is coaling
    radiusShrink: 0.6,          // burned-down radius as a fraction of fresh
    // Burn rate factor = burnBase + burnGain * H (a hotter fire burns faster;
    // at normal heat H~0.65 the factor is ~1, the nominal 5-6 min log).
    burnBase: 0.6,
    burnGain: 0.615,
    relight: 1.5,               // extra ignition rate per unit coal-bed warmth
    heat: {
      anchors: [0.35, 0.65, 0.95], // H target for 1, 2, 3 fresh logs (§5.4)
      phaseScale: { catching: 0.45, burning: 1.0, coaling: 0.18, spent: 0 },
      bedShare: 0.25,           // each unit of coal-bed warmth adds this much
      emberFloor: 0.02,         // H target of a bed alone (never zero)
      riseTauSeconds: 25,
      fallTauSeconds: 60,
    },
    coalBed: {
      emberFloor: 0.10,         // the bed's own faint, never-zero glow
      hGain: 0.6,               // ... plus this much per unit H
      riseTauSeconds: 8,
      fallTauSeconds: 100,      // fades over a minute or two when empty
    },
    // Honest initial states for ?preset= (logs: count/mass/ignition; the
    // prewarm then establishes the fluid and settles H around its target).
    presets: {
      default: { logs: 2, mass: 0.85, ignition: 1, heat: 0.65, bed: 0.35, prewarm: 12 },
      roaring: { logs: 3, mass: 1.0, ignition: 1, heat: 0.92, bed: 0.5, prewarm: 15 },
      dying: { logs: 1, mass: 0.2, ignition: 1, heat: 0.14, bed: 0.5, prewarm: 8 },
      empty: { logs: 0, mass: 0, ignition: 0, heat: 0.12, bed: 0.35, prewarm: 2 },
      snowy: { logs: 0, mass: 0, ignition: 0, heat: 0.12, bed: 0.35, prewarm: 2,
               snow: 'heavy' },
      cold: { logs: 0, mass: 0, ignition: 0, heat: 0.05, bed: 0.12, prewarm: 2 },
    },
    initial: { logs: 2, mass: 0.8, heat: 0.65 }, // §10 opening state
    // t018 auto mode: the scheduler that keeps the fire burning indefinitely
    // (key A). The next add is drawn from a randomized delay keyed to the
    // fire's state at scheduling time; once no live log is left the timer is
    // capped so the ember state never lasts long (§5.4's "couple of minutes").
    auto: {
      refuelDelay: [15, 75],    // no live log (or nearly spent): feed again
      maintainDelay: [50, 140], // one or two live logs: top up
      fullDelay: [110, 260],    // three live logs: wait for the burn-down
      retryDelay: [15, 45],     // an add attempt found all slots occupied
      emberCapSeconds: 70,      // ... never further than this to the next add
      maxPerAdd: 3,             // logs per scheduling event (three-slot cap)
    },
    events: {
      flarePerMinute: 6, flareBoost: 1.6, flareSeconds: 1.5,
      gustPerMinute: 1.5,
      popPerMinute: 20, popSparks: [3, 20],
      logShiftPerMinute: 1,
    },
    // The GPU ember system (t015, DESIGN §5.5): state lives in a small float
    // ping-pong texture updated by a shader pass; particles are born from hot
    // log surfaces, spark/pop bursts and the coal bed, rise on the sim's
    // velocity field and cool orange -> dark red. `rate` is sparks/second at
    // activity 1 (log output + bed warmth) and H factor 1; the live count
    // settles near rate * coolSeconds.
    embers: {
      count: 1200,             // pool capacity (CONFIG.quality.emberCount[0])
      coolSeconds: 4,          // base lifetime (varied per particle)
      twinkleHz: 6,
      riseSpeed: 0.6,          // buoyant rise floor (m/s)
      rate: 35,                // spawn rate constant (sparks/s per activity)
      couple: 0.85,            // how strongly embers follow the sim flow
      drag: 2.2,               // velocity relaxation toward the flow (1/s)
      burstGain: 4,            // embers thrown per spark-burst spark
      burstLife: [2.5, 5.0],   // burst spark lifetime range (s)
      chimneyShare: 0.06,      // fraction born with a long, fast flue rise
      ceiling: 4.0,            // kill above grateY + this (the flue; embers
                               // rise invisibly behind the lintel and cool)
      size: 0.02,              // world-space point size (m)
      intensity: 2.4,          // HDR emission scale (bloom threshold is 1.0)
    },
  },

  light: {
    // Fire lights (t008, DESIGN §5.6). Physical candela, decay 2. Two warm
    // point lights: the deep one (shadow caster) sits low in the firebox
    // behind the logs; the mouth one sits at the opening so its light
    // reaches the mantel front, the surround and the room. Both are driven
    // by the downsampled flame-target readback x multi-octave flicker,
    // scaled by H.
    deepCandela: 6.0,
    mouthCandela: 2.8,
    shadowMapSize: 1024,      // PCF cube map for the deep light (quality
                              // tier 0; the ladder scales it down later)
    readbackRef: 0.10,        // mean flame brightness that means "full output"
    readbackEverySeconds: 0.2, // low-frequency readback cadence (sim time)
    heatFloor: 0.12,          // intensity share that remains at H = 0
    flameFloor: 0.12,         // readback clamp: a dead fire still glows faint
    flameCeiling: 2.4,
    // Pale amber when dying -> deep gold when roaring (yellower when
    // hotter: the gold carries more green and less blue than the amber).
    fireColorCool: 0xff9e4d,
    fireColorHot: 0xffc71a,
    // Weak cool fill so the room never goes black; with no fire the window
    // (emissive, cool) reads brighter than the room.
    ambientIntensity: 0.12,
    ambientColor: 0x2a3a55,
    moonlightIntensity: 0.45,
    // The mouth light also casts (t012): it is the only fire light in front
    // of the sign, so it is the one that throws the sign's soft shadow onto
    // the breast. A smaller map than the deep light's keeps the cube cheap;
    // the extra log/grate shadows it adds fall inside the dark firebox. The
    // light is split main + shadowless fill (mouthFillShare of the output)
    // so the sign's shadow dims the breast warmly instead of cutting it to
    // the cool room fill; mouthShadowRadius softens the penumbra.
    mouthShadowMapSize: 512,
    mouthFillShare: 0.15,
    mouthShadowRadius: 4,
    // The sill's own light (t020): a cool skylight off the night glass onto
    // the shelf and its snow, and a warm bounce of the fire's light from the
    // room side onto the sill front. Short-range point lights (decay 2) that
    // hug the shelf, so the wall below the window stays at room darkness;
    // the bounce is scaled in window.js by the fire-glow envelope.
    sill: {
      skyCandela: 0.13, skyRange: 1.3, skyColor: 0xbdd0ee,
      bounceCandela: 0.10, bounceRange: 1.0, bounceColor: 0xff9e4d,
    },
  },

  // The hanging sign (t012, DESIGN §8): a little weathered plank on two rope
  // hangers, hung from hooks on the breast above the mantel, centred over the
  // firebox. Lettering: two lines ("Merry" / "Christmas") -- the layout that
  // fits the larger, more legible lettering on a sign this size.
  sign: {
    width: 1.12,
    height: 0.42,
    thickness: 0.05,
    textureWidth: 1024,
    textureHeight: 384,
    // Damped pendulum sway: theta'' = -(g/L) sin(theta) - c theta' + a(t),
    // with a(t) = forceScale * (baseForce + hForce * H) * smooth seeded
    // noise, so the sign sways slightly more when the fire roars. baseForce
    // is the faint always-on share (the flue draws even when cold).
    sway: {
      gravity: 9.82,
      damping: 0.34,           // 1/s
      baseForce: 0.06,
      hForce: 1.0,
      forceScale: 0.35,        // rad/s^2 at H = 1 with full noise
      twistShare: 0.35,        // twist about the vertical, vs the main sway
      ampDecaySeconds: 5,      // memory of the reported amplitude envelope
      freqs: [0.19, 0.43, 0.87, 1.7],  // Hz, incommensurate
      weights: [1.0, 0.7, 0.5, 0.3],
    },
  },

  snow: {
    coverageResolution: 512,     // snow coverage map over the glass (§7)
    // Accumulation: substantial coverage after ~5-10 min with no melting
    // (mean growth ~0.0011/s over the patchy growth mask). The frost creeps
    // inward from the frame edges and lower pane corners at frostSpreadRate.
    accumulateRate: 0.0015,      // thickness per second at full growth mask
    sillHeapRate: 0.0028,        // sill heap level per second (towards 1)
    frostSpreadRate: 0.15,       // inward diffusion of the coverage map (1/s)
    maxThickness: 1.0,
    // Melting (§7): melt = meltRate * max(0, H - meltThreshold), per second,
    // weighted to recede from each pane centre outward. A roaring fire
    // (H~0.95) melts ~0.15/s — well above accumulation; the default fire
    // (H~0.65) melts nothing. The sill heap shrinks at sillMeltGain * melt.
    meltThreshold: 0.75,         // H_melt (§7): above ~0.75 the fire melts,
                                 // below it the snow accumulates
    meltRate: 0.75,              // k
    sillMeltGain: 0.4,           // sill heap melt per unit of melt level
    // Wetness/runnels: rise while melting, dry out afterwards.
    wetRiseSeconds: 3,
    wetDrySeconds: 25,
    runnelRiseSeconds: 4,
    runnelDrySeconds: 30,
    readbackEverySeconds: 0.5,   // coverage downsample readback cadence
    noiseScale: 4.0,             // patchiness scale of the coverage noise
    // Glass look: pale cool snow / frosty veil / firelight glow (sRGB hex;
    // THREE.Color converts to the linear working space).
    snowColor: 0xcfdcea,
    frostColor: 0xbcc9de,
    glowColor: 0xff9e4d,
    // Initial coverage levels for ?preset= (base thickness + patchy noise +
    // frame-edge and lower-corner boosts + sill heap level).
    levels: {
      dusted: { base: 0.012, patch: 0.045, edge: 0.10, corner: 0.16, sill: 0.12 },
      heavy: { base: 0.30, patch: 0.50, edge: 0.62, corner: 0.85, sill: 0.68 },
    },
    layers: 3,                   // parallax flake depths (far, middle, near)
    flakesPerLayer: [200, 150, 100],
    // Base fall speeds far → middle → near, in outdoors-uv units per second
    // (the parallax: the far layer visibly falls slower than the near one).
    fallSpeeds: [0.030, 0.055, 0.090],
    // The flakes' shared wind: a slow seeded wander plus the fire event
    // scheduler's gust scaled by gustShare (window.js: wind.x += gust *
    // 0.0075 * gustShare), so a gust slants the fall instead of sweeping the
    // near layer sideways.
    wind: { wanderHz: 0.07, gustShare: 0.3 },
  },

  bloom: {
    threshold: 1.0,
    intensity: 0.6,
    radius: 4,
    mips: 5,
  },

  post: {
    exposure: 1.75,        // present-pass exposure before the ACES roll-off
                           // (ACES' near-black slope is ~0.21: without a lift
                           // the cold room's fill light crushes to black)
    vignette: 0.25,
    grain: 0.02,
    hazeStrength: 0.004,   // heat-haze refraction above the flames (§5.3)
    dither: 0.004,
    // Haze gate: the shimmer runs only while the whole-fire heat level H is
    // at least this high (a coal bed's ember shimmer alone never counts).
    hazeMinH: 0.30,
    hazeExtent: 0.6,       // how far above the opening the haze reaches,
                           // in opening heights
    sceneMSAA: 4,          // MSAA on the HDR stage target (the canvas no
                           // longer renders the scene directly)
  },

  audio: {
    masterFadeSeconds: 2,  // gain fade-in on start (§5.8)
    mutedByDefault: false,
    firePan: -0.15,        // fire sits slightly left of centre
    roarCutoffHz: 400,     // roar low-pass at full H (scales down as it dies)
    roarLevel: 0.5,        // roar gain ceiling at full H
    // t017 (DESIGN.md §5.8): roar tracking, crackle/pops, hiss, thuds, wind,
    // ember ticks. Rates are per minute at H = 1 and scale with H.
    roarTauSeconds: 1.5,        // roar level eases toward its H target
    brightnessRef: 1.2,         // fire-light envelope that means "full" mod
    brightnessTauSeconds: 0.8,  // slow modulation of the flame brightness
    cracklePerMinute: 55,       // base crackle rate (scales with H)
    hissCatchLevel: 0.03,       // sustained sizzle while a log catches
    tickMinSeconds: 3,          // ember ticks: gap range with no log burning
    tickMaxSeconds: 9,
    windBase: 0.03,             // faint muffled wind floor
    windGustGain: 0.22,         // ... plus this much per unit gust level
    gustRef: 12,                // |gustVec.x| that means a full swell
    panSpread: 1.6,             // world metres of burst-x per unit pop pan
  },
};