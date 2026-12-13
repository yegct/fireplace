# t013 plan: post-processing chain

The scene stops rendering straight to the canvas. New `src/post/pipeline.js`:
scene → RGBA16F HDR target at stage resolution → heat-haze refraction
(temperature field as displacement strength, masked above/around the flames,
subtle) → bloom down/up chain (wide soft halo on the HDR cores) → present
pass to a full-viewport canvas: ACES-like tone map (the one and only tone
map), gentle vignette, small grain/dither, and the letterbox bars (wall
colour, kept flat — no grain or vignette on the bars, so the kept t001
letterbox view keeps passing). Everything into targets stays linear (machine
profile); tone mapping happens once, at present.

New probe contract `window.__demo.postInfo()`:
`{ hdr, linearTargets, toneMap: 'aces', toneMapAtPresent,
bloom: {running, levels}, haze: {active, strength}, vignette, grain }`;
`haze.active` is true only while the fire is hot (a coal-bed ember shimmer
does not count). The locked checks probe exactly these fields.

Risks: frame time at 1920x1200 with the whole chain (several kept
frameTime views depend on the headroom); ACES darkens deep shadows, so the
kept "not a black hole" meanMin measures on dark regions need an exposure
that keeps the cold room readable; bloom must not wash the flames out; the
haze stays subtle.

Result: bloomed, rolled-off flame cores; a faint shimmer above the flames;
clean dark bars at 1920x1200; the cold room still reads, never crushed.
