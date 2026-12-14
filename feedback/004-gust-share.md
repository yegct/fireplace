about: t010
Soften the wind gusts on the falling snow: they currently sweep the flakes
almost sideways. Set CONFIG.snow.wind.gustShare from 0.6 to 0.3 (window.js
scales the fire scheduler's gust by 0.0075 * gustShare, so the snow wind.x
gust peak drops from ~0.068 to ~0.034 uv/s). That puts the near layer's gust
horizontal speed at ~0.03-0.05 uv/s against its 0.090 uv/s fall — a strong
slant instead of a horizontal sweep; the wander baseline and the far layer
stay as they are. Only the snow is affected: the same gust keeps pushing the
fire's velocity field (CONFIG.sim.gust) and the wind audio
(CONFIG.audio.windGustGain) at their current strengths.