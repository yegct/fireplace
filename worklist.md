# Worklist

## t001: Minimal page, letterboxed stage and test contract

Estimate: 1 h
Depends on: none

Get a minimal page running that every later task can be checked against: `src/index.html` template with the bundle marker, `src/main.js`, `src/config.js` (the single CONFIG object with all tunables from DESIGN.md §10, even the ones not used yet) and `src/prng.js` (seeded PRNG, `?seed=` support, random default). The renderer clears to a dark cabin-wall colour and a placeholder blockout is drawn: flat dark quads marking the fireplace/firebox, window and sign positions inside a fixed 16:9 stage that is letterboxed with bars at other aspect ratios. URL parameters `seed`, `warp`, `preset` and `quality` are parsed (warp/preset may be recorded but inert for now). The test contract is met: `window.__demo.ready` after the first drawn frame, a `frame` counter, `step(seconds)` advancing a simulation clock by fixed 1/60 substeps, and under `harness=1` nothing advances by real time while rAF keeps rendering.

Done: the page starts, the default view is not blank (placeholder shapes visible), probes read `ready`, an increasing `frame`, and a clock that only moves via `step()`.

## t002: Cabin shell blockout and fixed camera framing

Estimate: 2.5 h
Depends on: t001

Build the real shell geometry with flat dark materials and fix the camera per DESIGN.md §3: horizontal log wall, floor, a stone chimney breast slightly left of centre with a deep firebox opening (roughly 40-45% of frame width, 40-50% of height) and a blackened back wall, stone hearth in front of it, a heavy timber mantel beam over the opening, an iron grate inside the firebox, a window opening upper-right about a quarter of the frame width, and headroom above the firebox for the flue. The camera is fixed, at eye level facing the wall, with the 16:9 design aspect; fireplace, window and sign area stay inside the safe rectangle.

Done: the default view shows the §3 composition — fireplace left of centre, window upper right and unobstructed, mantel above the firebox — with the placeholder quads replaced by real geometry.

## t003: Procedural cabin materials

Estimate: 3 h
Depends on: t002

Replace the flat shell materials with procedural canvas-generated textures built at startup: the log wall gets horizontal round logs with chinking between them (height map converted to a normal map, knots, grain, weathering); the chimney breast and hearth get fieldstone with mortar joints and a normal map; the mantel and grate surrounds get timber/iron treatment; the firebox back is soot-blackened. A simple warm placeholder light (replaced by the fire light later) shows the surfaces respond. Palette stays dark warm browns and ambers inside.

Done: the wall visibly shows rounded log profiles with grooves that shade properly, the stone reads as stacked fieldstone, and the scene still holds 60 fps at 1920x1200.

## t004: Fire fluid simulation core

Estimate: 3 h
Depends on: t002

Implement the GPU Eulerian solver of DESIGN.md §5.2 in `src/fire/sim.js` with shader passes in `src/fire/shaders/`: 256x192 half-float ping-pong targets holding velocity (RG) and temperature/fuel/soot (RGB), plus pressure; per fixed 1/60 step: semi-Lagrangian advection with MacCormack correction, a constant-temperature source at the grate, buoyancy, evolving curl-noise turbulence, slow wandering drafts, vorticity confinement, divergence, ~20 Jacobi pressure iterations and projection, superlinear cooling, and solid boundaries at the firebox walls. The sim is visible via a simple emissive plane in the firebox that samples the temperature field (upgraded in t005). A config flag holds the curl-noise fallback (no pressure solve) for later use if the cost cannot be afforded.

Done: probes show temperature rising above the grate and a divergence-free-ish flow; a screenshot shows a warm flickering glow inside the firebox; a `frameTime` view stays within budget at 1920x1200.

## t005: Flame rendering

Estimate: 2.5 h
Depends on: t004

Turn the raw sim into fire per DESIGN.md §5.3: camera-facing planes in the firebox — one behind the logs' future position, one in front (dimmer, differently warped) — whose fragment shaders sample the sim through an animated fbm domain warp scaled by local velocity and temperature; temperature maps through a blackbody LUT generated at startup (deep red edges, orange, yellow, yellow-white, faint blue-white at the hot base); flames are emissive, additive and HDR (values above 1); a low-opacity normally-blended soot layer darkens the upper tips and fades up the flue. The debug plane from t004 is removed.

Done: the firebox shows textured, licking flame shapes with a blown-out bright core and dark soot above, clearly standing out from the stone around it.

## t006: Logs and the fuel model

Estimate: 3 h
Depends on: t002

Add the logs per DESIGN.md §5.4/§5.5: three fixed grate slots (two bottom, one across the top), each a rough irregular cylinder with vertex noise that shrinks to ~60% radius as it burns, with procedural bark giving way to blocky char with glowing seams as `char` rises. Pressing Space or L places a log in the next free slot (bottom slots first), ignored when all three are full; the log drops in with a small settle and a spark burst when it lands on a hot bed. Each log carries `mass` (1→0), `ignition` (0→1 over ~20-30 s), `phase` (catching→burning→coaling→spent, coaling below mass ~0.25) and burns down at a nominal rate; state is exposed for probes.

Done: probes show a log count that stops at three, mass decreasing and phases progressing across simulated time, and screenshots show logs resting on the grate and shrinking as they burn.

## t007: Emitters, fire heat level H, events and the initial state

Estimate: 3 h
Depends on: t004, t006

Couple the fuel model to the simulation per DESIGN.md §5.4: log surfaces inject fuel and temperature (modulated by ignition/phase, multi-scale per-log noise and contact-point bias); the heat level H eases toward a concave saturating target (1 log ≈ 0.35, 2 ≈ 0.65, 3 ≈ 0.95, coals a little) with rise τ ≈ 25 s and fall τ ≈ 60 s; burn rate rises with H; coaling logs become glowing coals; spent logs collapse (visible shift + spark burst) into a persistent coal bed whose glow follows H and fades to a faint never-zero ember shimmer when empty, relighting faster onto warm coals. Add the seeded event scheduler (flare-ups, gusts, pops of 3-20 sparks, rare log shifts; rates scale with H). The scene now opens in the §10 state — two fully-ignited logs at mass ≈0.8, H settled near 0.65 — via a startup prewarm, and `?preset=`/`?warp=` drive honest states (default, roaring, dying, empty, snowy, cold) for checks.

Done: probes show H settling near 0.65 with two logs, higher with three, decaying toward the ember floor when empty; fire brightness and flame height visibly grow with added logs; a dying fire gets smaller and lazier on its own.

## t008: The fire as a light source

Estimate: 2.5 h
Depends on: t002, t007

Implement DESIGN.md §5.6: one or two warm point lights in the firebox whose intensity comes from a low-frequency readback of a downsampled flame target plus multi-octave flicker, scaled by H and yellower when hotter; that light casts shadows (logs, grate, later the sign) across the hearth, surround and wall so they dance; cabin walls, mantel and glass receive the warm light; the window's outdoor view stays cool; a weak cool ambient/moonlight fill keeps the room from ever going fully black, and with no fire the window reads brighter relative to the room.

Done: probes show light intensity tracking H (roaring floods, one log leaves corners dark); screenshots show warm flickering light on the shell with visible log shadows on the hearth and a cold blue window.

## t009: Window frame, glass and the outdoors

Estimate: 2.5 h
Depends on: t002

Build the window per DESIGN.md §7: timber frame with mullions (2x3 panes) and sill in the wall opening, glass, and an "outdoors" scene rendered to its own small offscreen target and shown through the glass: dark blue-violet night sky, a hint of moonlight, soft distant pine silhouettes and a faint horizon glow. The outdoor view stays cool and blue regardless of the fire, giving the warm-inside/cold-outside contrast.

Done: screenshots show a framed window upper-right with a believable night outdoors behind the glass, distinctly cooler than the firelit room; probes confirm the outdoor target renders and updates.

## t010: Falling snow

Estimate: 2 h
Depends on: t009

Add the snowfall of DESIGN.md §7 to the outdoors layer: three parallax depth layers of instanced flakes (far smaller, slower and blurrier — cheap depth of field), varying size, speed and brightness, drifting with a shared wind field (slow wandering plus rare gusts shared with the fire's gust events) plus per-flake wobble, integrated in a vertex shader from the sim clock so no per-flake CPU work is needed. Constant modest density.

Done: probes show flake positions advancing with simulated time; screenshots show snow visibly falling in all three depth layers through the window, and the window region reads textured compared with the clear night sky.

## t011: Snow accumulation and melting

Estimate: 3 h
Depends on: t007, t010

Implement DESIGN.md §7 accumulation and melting: a 512x512 GPU snow coverage map over the glass and sill that grows over minutes — a rising sill heap, frost spreading inward from the lower pane corners and frame edges, and a thin patchy noise-driven layer on the glass — with thickness controlling opacity, bumpiness and a faint firelight glow. Melting is `k*max(0, H − H_melt≈0.85)`, so only a roaring fire melts; it recedes from each pane's centre outward (edges last) and the sill heap shrinks from the room-facing side; refractive droplets and runnels streak down the glass while melting and dry out after. Rates live in the config block.

Done: probes show coverage growing under `?preset=snowy`/long warp and falling under a settled roaring fire; screenshots show the snowy window much whiter than the lightly dusted one, with runnels visible while melting.

## t012: The "Merry Christmas" sign

Estimate: 2 h
Depends on: t002, t007

Add the sign per DESIGN.md §8: a weathered wooden plank on two short rope or chain hangers, hung above the fireplace and centred over it, with "Merry Christmas" lettering drawn to a canvas texture in a generic serif stack (one or two lines — whichever is larger and more legible within the plank — hand-distressed with paint wear and grain showing through; hand-drawn lettering if the fallback font looks wrong). It is a little sign: it receives the fire's warm flickering light and casts a soft shadow on the wall, and it sways as a damped pendulum with small noisy forcing scaled by H, so it sways slightly more when the fire roars.

Done: probes show the sign exists and its sway amplitude grows with H; screenshots show legible lettering, warm firelight on the plank and a soft wall shadow.

## t013: Post-processing: bloom, tone mapping, heat haze, letterbox present

Estimate: 2.5 h
Depends on: t005

Build the hand-rolled post chain of DESIGN.md §5.7: the scene renders into an HDR half-float target; a heat-haze pass refracts it above and around the flames using the temperature field as displacement strength (subtle); a bloom chain adds a wide soft halo on the HDR cores; the present pass to the canvas applies ACES-like tone mapping, a gentle vignette, small dithering/film grain and the letterbox (bars in the dark cabin-wall colour outside the 16:9 rect). Everything into targets stays linear; tone mapping happens once, at the present pass.

Done: probes show the haze displacement active while the fire is hot and the bloom chain running; screenshots show bloomed flame cores, a subtle shimmer above the flames, and clean letterbox bars at 1920x1200.

## t014: Controls, keyboard overlay and debug overlay

Estimate: 2 h
Depends on: t007, t011

Implement DESIGN.md §9: a translucent keyboard-help overlay styled to the cabin (warm text on dark wood), shown when the page opens, listing Space/L, F, M, D, H/Enter; pressing any key hides it (300 ms fade) and that keypress does nothing else; H or Enter brings it back any time. It sits low in a corner so it never covers the fire, window or sign more than necessary. The `D` debug overlay shows FPS, per-log slot/phase/mass, H, snow coverage, sim resolution and the timescale, adjusted with `[` and `]` from 1x to 32x. `F` toggles fullscreen; `M` toggles a muted flag (sound itself arrives in t017).

Done: probes show the overlay visible at load, dismissed by a keypress that has no other effect (log count unchanged), back on H; the debug overlay toggles with D and the timescale control changes the simulation speed.

## t015: Ember particles and coal-bed glow

Estimate: 2 h
Depends on: t007

Add the ember system of DESIGN.md §5.5 as a true GPU particle system (stretch feature, simplified if it threatens frame time): a few hundred to two thousand additive point sprites whose state lives in a small float texture updated by a shader pass — born from hot log surfaces and pop bursts, rising on the sim's velocity field so they follow the draft, drifting, twinkling and cooling from orange to dark red to nothing, with a very few escaping up the chimney. The coal bed beneath the logs is a glowing procedural pile with slowly shimmering hot spots whose brightness follows H, persisting after logs are spent.

Done: probes show ember count responding to H and pops; screenshots show twinkling sparks rising from the fire and a glowing coal bed; the frame-time view still passes.

## t016: Adaptive quality and the frame budget

Estimate: 2 h
Depends on: t013, t015

Complete the adaptive-quality ladder of DESIGN.md §10 / discussion.md: with the full scene in place, an auto-scaler measures median frame time and steps quality down in order — lower bloom resolution, fewer Jacobi iterations, lower sim resolution (256x192 → 192x144 → 128x96), fewer ember particles, then smaller/off shadows — never dropping the fire; `?quality=low|medium|high` forces a tier. Defaults are set conservatively with margin (frame time varies several ms on this machine) so the steady state sits well under 16.7 ms at 1920x1200.

Done: probes report the active tier and it reacts to forced levels; a full-scene `frameTime` view at 1920x1200 passes with the fire at full strength.

## t017: Procedural audio

Estimate: 2.5 h
Depends on: t014

Add the fully procedural Web Audio of DESIGN.md §5.8 (stretch, late; cut or reduced if it endangers the visuals): a low-passed brown-noise roar whose level and brightness follow H and a slow modulation of flame brightness; crackles and pops as short band-passed noise bursts with fast decay and randomised pitch, rates scaling with H, pop sounds firing in the same substep as the visual spark bursts and panned to the burst; a hiss when a fresh log is added and while it catches; low thuds on log landing and heavier ones with crackle on collapse; faint muffled wind swelling with the gusts that push the snow; and, as the fire dies, only occasional soft ember ticks. The fire sits slightly left of centre; the AudioContext is created and started on the overlay-dismissing keypress with a ~2 s master fade-in, sound on by default; `M` mutes; the context suspends when the tab is hidden.

Done: probes show the audio graph running after a keypress, muted state toggling with M, and the roar level tracking H; sound is in sync with visual events (checked via shared event state).