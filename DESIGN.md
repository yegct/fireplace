# Christmas Fireplace: Design

A single-page, fixed-camera Christmas scene: a log-cabin interior dominated by a
roaring (or dwindling) fire, with a snowy window above and to the right and a
small hanging "Merry Christmas" sign above the fireplace.

The fire is the product. Everything else exists to frame it and to make it look
better.

---

## 1. Goals and non-goals

**Goals**

- A fire that looks impressive and is *dynamic*: it is simulated, not looped, so
  it never repeats.
- A small, legible simulation of fuel: you add logs, the fire grows over about a
  minute, logs burn down, the fire fades unless you feed it.
- A window with snow that falls, slowly accumulates, and melts back when the
  fire is at full strength.
- A cozy log-cabin look, lit mostly by the fire itself.

**Non-goals**

- No larger room (no couch, tree, stockings, and so on). The fireplace fills much of
  the frame and the window stays clearly visible.
- No camera movement. The camera is fixed.
- No save/load, accounts, or network features.
- No external asset files. Everything is procedural.

## 2. Constraints

- **Display:** designed for 16:9, fullscreen-friendly, and it must still look
  right at other aspect ratios (see §3).

## 3. Composition

The camera is fixed, at roughly eye level and facing the wall. Rough layout at
16:9 (not to scale):

```
+--------------------------------------------------------------+
|  log wall                                    +-----------+    |
|                                              |  window   |    |
|                                              |  (snow)   |    |
|             ||     ||                        +-----------+    |
|          +------------------+                                 |
|          |  MERRY           |  <- hanging sign                |
|          |  CHRISTMAS       |                                 |
|          +------------------+                                 |
|     ====[ mantel beam ]===========                            |
|     |  stone chimney breast   |                               |
|     |  +-------------------+  |                               |
|     |  |                   |  |                               |
|     |  |     F I R E       |  |                               |
|     |  |   (logs on grate) |  |                               |
|     |  +-------------------+  |                               |
|     |__[ hearth stones ]______|                               |
+--------------------------------------------------------------+
```

- The fireplace opening occupies roughly 40-45% of frame width and 40-50% of
  frame height, centered slightly left of center. With the stone surround and
  hearth it takes up well over half the display.
- The window sits above and to the right, about a quarter of the frame width.
  It must stay unobstructed by the fire's glow, the sign and the mantel.
- The sign hangs from the mantel beam (or a hook above it), centered over the
  fireplace.
- Other aspect ratios: keep the scene at a fixed design aspect and fit it to the
  viewport. Narrower screens letterbox (dark cabin-wall color); wider screens
  extend the log wall left and right. The fireplace, window and sign must always
  stay inside a "safe rectangle".

## 4. Scene architecture

A three.js scene with a fixed perspective camera, made of a few layers:

1. **Cabin shell:** a wall plane with horizontal round logs and chinking (a
   normal-mapped procedural texture), a stone chimney breast and hearth, a heavy
   timber mantel beam, and a dark interior to the firebox (back wall blackened
   with soot).
2. **Window:** a timber frame and mullions (e.g. 2x3 panes), a sill, glass, and
   a separate "outdoors" render for what's seen through it (§7).
3. **Sign:** a plank on two short ropes or chains, with a canvas-drawn text
   texture (§8).
4. **Logs:** one mesh per log (up to three), with procedural bark/char/ember
   textures (§5.5).
5. **Fire:** the simulated flame volume, drawn as camera-facing planes in the
   firebox (§5.2-5.4).
6. **Lighting and post:** dynamic lights driven by the fire, then
   bloom/tone-mapping/heat-haze (§5.6-5.7).

Rendering is HDR (half-float render targets), then tone-mapped to the screen.
The scene is rendered to an offscreen target first, so the heat-haze pass can
distort what's behind the flames.

## 5. The fire (the critical part)

### 5.1 Why simulate

A looped sprite or scrolling-noise shader looks fine for five seconds and then
reads as a pattern. We want licks of flame that rise, curl, split and fade,
flare up occasionally, and respond to how much fuel there is. So the flame is a
real (if cheap) fluid simulation, rendered with physically motivated color, and
lit into the scene.

### 5.2 Fluid simulation (GPU)

A 2D Eulerian grid solver in fragment shaders with ping-pong half-float render
targets. The domain covers the firebox opening plus some headroom above it (the
top is hidden behind the lintel).

- **Resolution:** 256x192 by default (scalable, §10). It is far below display
  resolution; high-frequency detail is added at render time (§5.3).
- **Fields:**
  - `velocity` (RG)
  - `temperature` (R): drives color and buoyancy
  - `fuel` (G): unburned vapor released from the logs, converted to heat as it
    advects and mixes
  - `soot` (B): dark smoke particulate, visible in the upper flame tips and
    above
- **Per-step pipeline (fixed 1/60 s timestep, independent of frame rate):**
  1. Advect all fields (semi-Lagrangian with MacCormack correction, to keep flame
     edges crisp).
  2. Apply emitters from the logs (§5.4): inject `fuel` and `temperature`.
  3. Combustion: `fuel` converts to `temperature` at a rate that depends on
     temperature (ignition) and produces `soot` at the tips.
  4. Forces: **buoyancy** proportional to `temperature` minus ambient, plus a
     small **curl-noise** turbulence force whose strength and scale evolve over
     time, plus slowly wandering **drafts** (a gentle global sway) and rare
     **gusts**.
  5. **Vorticity confinement**, to preserve and amplify swirls that numerical
     diffusion would otherwise smooth away (this is what gives the "licking"
     look).
  6. **Pressure projection** (about 20 Jacobi iterations) to keep the flow
     divergence-free. If this proves too costly on weak GPUs, fall back to a
     divergence-free curl-noise-driven velocity with no solve.
  7. **Cooling:** temperature decays with a radiation-like (superlinear) law,
     which sets the flame height naturally. Hotter and more fuel means a taller
     flame.
  8. Boundaries: the firebox walls and the logs' solid regions block flow.
     Logs are rasterized into an obstacle mask each frame, so flames part around
     the logs and pass through gaps between them (the "chimney effect" between
     stacked logs).
- **Emergent size:** flame size is never set directly. It comes from how much
  fuel and heat the emitters inject, so more logs and fresher logs give
  taller, wider, brighter fire, and a dying fire gets smaller and lazier on its
  own.

### 5.3 Rendering the flame

The raw sim is blurry at display resolution. At render time:

- **Domain-warped lookup:** sample the sim through a small, animated fbm warp,
  scaled by local velocity and temperature, to add fine tongues and wisps the
  grid can't resolve.
- **Color from temperature:** map temperature through a 1-D blackbody-style LUT
  (generated at startup): deep red at the cool edges, orange, then yellow,
  then yellow-white, with a faint blue-white tint at the hot, fuel-rich base
  where the logs feed it.
- **Emission and opacity:** flames are emissive and additive. Brightness is
  HDR (values above 1), so the core blows out and the bloom does the rest.
- **Soot / smoke:** a low-opacity, normally-blended dark layer driven by
  `soot` appears above and at the tips, thinning to nothing as it rises up the
  flue.
- **Two flame layers for depth:** one behind the logs and one in front.
  The front layer is a dimmer, differently warped sample of the same sim. This
  produces flames licking around the front of the logs, instead of a flat
  sheet sitting behind them.
- **Heat haze:** a post-process refraction that distorts the already-rendered
  scene above and around the flame, using the temperature field as the
  displacement strength. It is subtle, but it adds a lot of realism.

### 5.4 Emitters and the fuel model

The coupling between game state and simulation is the heart of the design.

**Logs.** Each log is in one of up to three slots on the grate: two on the
bottom, one stacked across the top. Slot positions are fixed so that logs
visibly rest on each other and on the grate. Each log has:

| State | Meaning |
|---|---|
| `mass` | 1.0 when fresh, burns down toward 0. |
| `ignition` | 0 -> 1 after being placed (about 20-30 s to fully catch). |
| `phase` | catching -> burning -> coaling -> spent. |
| `char` | 0 -> 1, a visual surface-charring level that follows burn progress. |

- **Placement:** pressing the add-log key places a new log in the next free
  slot (bottom slots first, then the top). Ignoring input when all three slots
  are full. The log drops in, with a small settle, and a little spark burst when
  it lands on a hot fire. Its `ignition` ramps up, which is the primary reason
  the fire takes about a minute to grow.
- **Burning:** `mass` decreases at a rate that rises with the fire's heat level
  (a hotter fire burns logs faster), so a nominal log lasts roughly **5-6
  minutes** at normal heat. All timings are constants in one config block.
- **Coaling:** when `mass` falls below about 0.25 the log stops producing tall
  flames. It becomes a glowing coal: low flame emission, strong ember glow,
  still producing heat.
- **Spent:** when `mass` reaches about 0 the remaining log collapses
  (a visible shift and a spark burst) and adds to the **ash and coal bed** at
  the bottom of the firebox, which persists and glows in proportion to the
  fire's heat.
- **Collapse and settle events:** as lower logs burn away, upper logs settle
  and tilt. This is a good source of randomness and a good moment for a flare of
  sparks.

**Emitter output.** Each log contributes emitter strength along its upper and
side surfaces. This is modulated by:

- `ignition` and `phase` (flames fade out in the coaling phase),
- a per-log, per-location noise field that flickers at several time scales,
  so the fire doesn't pulse uniformly,
- a bias toward the places where logs touch or cross, which burn hottest.

**Fire heat level `H` (0 to 1).** A smoothed, whole-fire value that represents
how hot the firebox is, including radiant heat from the stone:

- `target(H)` is a concave, saturating function of the logs' combined output.
  Anchor points with fresh logs: 1 log is about 0.35, 2 logs about 0.65, 3 logs
  about 0.95. Coals contribute a small amount each.
- `H` eases toward the target with a **rise time constant of about 25 s**
  (so adding a log yields roughly 90% of the change in about a minute) and a
  slower **fall time constant of about 60 s** (the stone holds heat).
- `H` drives the dynamic light intensity, how fast logs burn, the haze, the
  sign's sway, and the snow melt (§7).

**Zero logs.** When the last log is spent, the emitters stop and the sim's
fuel and temperature drain away within seconds: flames die out completely,
last flickers first near the coal bed. The coal bed then fades over a minute
or two to a **faint ember glow that stays on indefinitely**: a few dim red-orange
spots that slowly shimmer and occasionally brighten, never reaching zero. The
room falls back to a cold, blue, moonlit cabin lit faintly by those embers, with
the window now brighter relative to the room. Adding a log at any time re-lights
the fire from the coals, a bit faster if the coals are still warm.

**Randomness and "liveliness".** Beyond the simulation's own chaos, a small
event scheduler occasionally fires:

- flare-ups (a short, local boost to fuel injection),
- gusts (a brief lateral push on the whole field),
- pops (a burst of 3-20 sparks from a random hot point on a log),
- a rare big shift of a log (a sound and flare, if audio is enabled).

Event rates scale with `H` (a dying fire pops less). Events are seeded from a
PRNG (see §10).

### 5.5 Logs, coals, and embers (the rest of the fire's look)

- **Geometry:** each log is a rough cylinder (slightly irregular, with
  vertex noise), shrinking in radius as `mass` decreases (down to about 60%
  of its fresh radius).
- **Textures (procedural):** bark on fresh wood (ridged noise), then
  charring: dark blocky "alligator" cracking, with glowing seams. A per-log
  **heat map** (along the length, around the circumference) is animated with
  slow noise. Emission comes from the cracks and from the hot underside and
  ends, scaled by `char`, `phase` and `H`.
- **Embers:** small additive point sprites (a GPU particle system, a few
  hundred to a couple of thousand). They are born from hot log surfaces and
  pops, rise on the sim's velocity field (so they follow the draft), drift,
  twinkle and cool from orange to dark red to nothing. A very few escape up the
  chimney.
- **Coal bed:** a glowing procedural pile at the bottom with slowly
  shimmering hot spots, brightness following `H`.

### 5.6 Fire as a light source

This is almost as important as the flame itself. The fire lights the room.

- One or two dynamic point lights in the firebox (warm orange, slightly
  yellower when hotter), with intensity driven by the sim's overall
  brightness (read back at low frequency from a downsampled target) plus
  multi-octave noise flicker. Scaled by `H`, so a three-log fire visibly floods
  the room and a one-log fire leaves the corners dark.
- The logs cast shadows from this light across the hearth and the surround;
  the shadows dance.
- The cabin walls, mantel, sign and the glass of the window all receive the
  warm light. The **window's outdoor view stays cool and blue**, giving a
  warm-inside / cold-outside contrast.
- A weak cool ambient/moonlight from the window ensures the room never goes
  completely black, even with no fire.

### 5.7 Post-processing

HDR bloom (with a wide, soft halo), ACES-like tone mapping, the heat haze
(§5.3), a gentle vignette, and a small amount of dithering/film grain to avoid
banding in the dark gradients.

### 5.8 Sound

Fully procedural audio via Web Audio (no audio files), driven by the same state
and events as the visuals so sight and sound stay in sync:

- **Roar:** low-passed brown/pink noise, with level and brightness following `H`
  and a slow modulation tied to the flame's overall brightness.
- **Crackles and pops:** very short noise bursts through band-pass filters with
  fast exponential decay, with randomized pitch and loudness. Rates scale with
  `H`. Pops tied to a visual spark burst (§5.4) play at the same moment, panned
  to the burst's position.
- **Hiss:** a brief sizzle of high-passed noise when a fresh log is added, and a
  little more while a new log is still catching.
- **Thuds:** a low, short thump when a log lands, and a heavier one with a
  crackle when a log collapses or settles.
- **Wind:** a faint, muffled wind (filtered noise, as if heard through glass)
  that swells with the same gusts that push the snow (§7).
- **Dying fire:** as `H` falls, the roar thins out and the crackles space out. With
  no logs, only the occasional soft tick from the embers remains, in keeping
  with the faint glow that never goes out.
- **Mix:** the fire sits slightly left of center in the stereo field. A master gain
  fades in over about 2 s when the audio starts.
- **Starting the audio:** browsers only allow audio after a user gesture. The
  keypress that dismisses the keyboard overlay (§9) is that gesture, so the
  `AudioContext` is created and started there, with sound **on by default**.
  Until then the scene is silent. `M` mutes and unmutes. When the tab is hidden the context is suspended.

## 6. Cabin and fireplace

- **Walls:** horizontal round logs, with chinking between them. A procedural
  height/normal map gives each log a rounded profile, knots, grain and weathering.
  Lit by the fire, with the grooves shading properly so the wall visibly
  responds when the fire flares.
- **Fireplace:** a fieldstone chimney breast (procedural stone with mortar
  joints and normal map), a deep firebox with a soot-blackened back wall, a
  stone hearth, an iron grate/andirons that the logs rest on, and a heavy
  timber mantel.
- **Palette:** dark, warm browns and ambers for the room; deep blues outside.
  Nothing else bright competes with the fire.

## 7. Window and snow

**Outdoors view:** rendered to its own small offscreen target and shown through
the glass: a dark blue-violet night sky, a hint of moonlight, soft distant pine
silhouettes and a faint horizon glow.

**Falling snow (outdoors layer):**

- Three parallax depth layers of flakes (far, middle, near), as GPU instanced
  points or quads. Varying size, speed, and brightness; the far ones are
  smaller, slower and blurrier (a cheap depth of field).
- Each flake drifts with a shared wind field (slow wandering plus rare gusts)
  plus its own wobble.
- Constant, modest density; no precipitation variation is needed for the first
  version.

**Accumulation on the window:**

- A 2D **snow coverage map** (a texture, e.g. 512x512 over the glass and sill)
  stores snow thickness. It slowly grows:
  - on the **sill** (a heap that rises over time),
  - in the **lower corners of each pane** and along the frame edges, spreading
    inward like frost and drifting snow,
  - and as a thin, patchy layer on the glass, driven by noise so it grows
    organically.
- Rendering: thickness controls how opaque, white and bumpy the snow looks;
  thin patches are frosty and translucent, thick patches block the view
  and glow faintly with the room's firelight.
- **Rate:** a visible change over several minutes; substantial coverage after
  roughly 5-10 minutes of no melting. The numbers live in the config block.

**Melting:**

- Melt rate is a function of `H`, with a threshold:
  `melt = k * max(0, H - H_melt)` where `H_melt` is about 0.75, so only a
  roaring fire (three good logs) produces net melting; below that, snow
  continues to accumulate (more slowly or not at all near the threshold).
  Because `H` is smoothed and logs burn down, a fresh three-log fire melts, and
  the effect fades as the logs shrink.
- Melt is **not a plain fade.** It recedes from the **center of each pane
  outward** (the glass is warmest there, and the edges stay cold), the
  edges retreat last, and the sill heap shrinks from the room-facing side.
  Water **droplets and runnels** (small refracting streaks) run down the glass
  while melting is active and dry out afterward.

## 8. The sign

- A weathered wooden plank with a rounded rope or chain hanger at each end,
  hung above the fireplace.
- Text: "Merry Christmas", on **one line or two ("Merry" / "Christmas")**. The
  implementing LLM decides, based on how well the text fits the sign: whichever
  layout gives the larger, more legible lettering within the plank, with
  comfortable margins, wins. The sign's size and proportions may be adjusted to
  suit the chosen layout, as long as it stays a *little* sign (§3). Drawn to a canvas
  texture with a generic serif font stack, hand-distressed (paint wear, grain
  showing through). No font files; if the fallback font looks wrong, we hand-draw
  the lettering.
- It receives the fire's warm, flickering light and casts a soft shadow on the
  wall.
- **Motion:** a damped pendulum with a small, constant, noisy forcing, scaled by
  `H`, so it very slightly sways more when the fire roars.

## 9. Controls

| Key | Action |
|---|---|
| `Space` or `L` | Add a log (ignored if three logs are present). |
| `F` | Toggle fullscreen. |
| `M` | Mute/unmute sound. |
| `D` | Toggle the debug overlay. |
| `H` or `Enter` | Show the keyboard overlay. |

**Keyboard overlay:** a translucent panel, styled to suit the cabin (warm
text on a dark wood-toned background), listing the keys above. It is **shown when
the page opens**, and **pressing any key hides it**. That keypress does nothing
else: while the overlay is showing, keys have no effect other than dismissing it,
and the other controls take effect only once it is hidden. `H` or `Enter`
brings it back at any time (and the next keypress dismisses it again, with the
same rule). It sits over a corner or the lower part of the screen so
that, even while shown, it does not cover the fire, the window or the sign
more than necessary. Fading it in and out (about 300 ms) is nicer than a hard
cut.

Debug overlay: FPS, logs (slot, phase, mass), `H`, snow coverage, sim
resolution, and a time-scale control (`[` and `]`, from 1x to 32x), which makes
it practical to test five-minute burn times and snow accumulation without
waiting.

Nothing else is interactive. There is no remove-log key: logs leave by burning.

## 10. Performance, quality and testing

- **Timestep:** the simulation advances in fixed 1/60 s steps (with a cap on
  steps per frame so a stalled tab doesn't spiral). Rendering is decoupled.
  When the tab is hidden, time stops or is clamped, so a returning user doesn't
  see a snowed-over window.
- **Adaptive quality:** if the frame time stays above budget, step down in
  order: lower bloom quality, fewer Jacobi iterations, lower sim resolution
  (256x192 -> 192x144 -> 128x96), fewer ember particles. Never drop frame rate
  by dropping the fire.
- **Initial state:** the scene opens with **two good logs** already burning:
  both fully ignited, in the burning phase with mass around 0.8, and `H` already
  settled at about 0.65, so the first frame shows a healthy fire instead of a
  ramp-up. The window starts lightly dusted, the keyboard overlay is shown
  (§9), and the third slot is free for the first added log.
- **Determinism:** a seeded PRNG for event scheduling and noise offsets
  (`?seed=123` in the URL), so a good-looking or buggy moment can be reproduced.
- **Config:** every tunable (burn times, time constants, melt threshold, snow
  rates, sim parameters, light intensities) sits in one object at the top of
  the file. Note that you are only expected to actually plan, implement, and
  test the decided, fixed, configuration values. Supporting different values
  in there is a stretch goal at best.


