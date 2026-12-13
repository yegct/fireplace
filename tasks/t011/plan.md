# t011 plan: snow accumulation and melting

- New `src/world/snow.js`: a 512x512 half-float ping-pong coverage map over the
  glass and sill. Growth over minutes: sill heap rising, frost spreading inward
  from the lower pane corners and frame edges, thin patchy noise-driven layer on
  the glass; thickness drives opacity, bumpiness and a faint firelight glow.
  Melting `k*max(0, H - H_melt≈0.85)` recedes from each pane centre outward
  (edges last), sill heap shrinks from the room-facing side; refractive
  droplets/runnels streak down the glass while melting and dry out after. All
  rates stay in `CONFIG.snow`; the current rates need retuning so a roaring
  fire (H≈0.93) gives *net* melt and the default fire (H≈0.65) none.
- `preset=snowy` loads with heavy coverage (no logs). `state().snow` must expose
  `{ coverage, sill, runnels }` — `runnels` a 0..1 melt-streak activity level,
  exactly 0 when dry; the locked checks read these fields.
- Risks: the default "lightly dusted" state must not wash out t009/t010's kept
  "cool blue night" and texture measures; the per-substep 512² pass plus the
  snow/runnel shaders must stay inside the frame budget (a frameTime view
  guards it); runnels must actually read in the close view.
- Result: the window frosts over minutes, a roaring fire melts it back from the
  pane centres with runnels, and the snowy window reads pale and bright in the
  cold dark room while the lightly dusted one stays a cool night.