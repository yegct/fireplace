about: t011
Fix the melt-runnel flow direction on the window glass. The runnels currently
scroll upward: in src/world/shaders/snowglass.frag the three noise octaves are
sampled at "uv.y * k - uTime * speed" (lines ~56-58), and since the glass is an
unrotated PlaneGeometry viewed from inside the room (v=1 at the top), the
pattern moves toward increasing uv.y, i.e. up the glass. DESIGN.md §7 (and the
shader's own comment) say the droplets and runnels run DOWN the glass. Flip the
sign of the time term (sample at "uv.y * k + uTime * speed") so the streaks
scroll downward; keep the octaves, speeds, wetness gating, refraction wobble
and highlight strengths as they are.