# t004 changes — Fire fluid simulation core

New `src/fire/sim.js`: the DESIGN §5.2 GPU Eulerian solver. 256x192 half-float
ping-pong targets hold velocity (RG) and temperature/fuel/soot (RGB) plus a
pressure target; per fixed 1/60 step it runs semi-Lagrangian advection (velocity
and scalars), a constant-temperature flickering grate source, buoyancy +
evolving curl-noise turbulence + slow wandering drafts + drag, vorticity
confinement, divergence, 20 warm-started Jacobi pressure iterations and
projection with solid firebox walls (open top), and superlinear (T^2) cooling.
Shader passes live in `src/fire/shaders/`. A config flag
(`CONFIG.sim.curlNoiseFallback`) holds the divergence-free curl-noise fallback
(no pressure solve). `window.__demo.simInfo()` returns res / meanTemp /
meanSpeed / meanDivergence and grate/top/wall temperature bands from a
downsampled (64x48, float) readback.

`src/fire/glow.js` + `fire/shaders/flame.*`: the simple t004 visual — one
additive emissive plane in the firebox sampling the temperature field through a
warm blackbody-style ramp (replaced by t005). The sim domain maps to the
firebox opening (cabin now exposes `fireboxWorld`); the plane shows the lower
part of the domain, headroom hidden behind the lintel.

`main.js` steps the sim in fixed substeps, prewarms ~12 s at load so frame one
already shows an established fire, and re-points the glow at the current scalar
target each frame.

Screenshots (`fire-glow`, `fire-live`): a warm fire in the firebox — bright grate
band with rising, curling tongues and plumes — standing clearly brighter and
warmer than the log wall beside it; hotter at the grate than the top/walls; a
divergence-free-ish evolving flow. `frameTime` view: 0.92 ms at 1920x1200.

Note: the MacCormack anti-diffusion correction is implemented in `advect.frag`
behind `CONFIG.sim.macCormack`, but defaults off — at every strength it spiked
the plume's sharp temperature front at this resolution; plain semi-Lagrangian
advection renders clean and t005 adds crisp tongues at render time. See
`attempt-log.md`.