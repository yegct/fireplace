# Plan: t015 — Ember particle system

Add `src/fire/embers.js`: a few hundred to two thousand additive point
sprites, state in a small float ping-pong texture updated by a shader
pass, drawn as `THREE.Points`. Born from hot log surfaces, spark/pop
bursts (route `sparkBurst` through it) and the coal bed; rise on the sim's
velocity field (no readback), drift, twinkle, cool orange → dark red →
gone, a few escaping up the flue; count and rate scale with H;
`emberCount` into `state()`. Risk: frame time — t013's kept `post-chain`
frameTime view catches a regression; simplify rather than miss budget.
Checks: a default-view chain (a landing burst, then 60 s of rising H,
must each raise `emberCount`), a kept `cam=hearth` close view for the
reviewer to see sparks rise, a `preset=cold` view proving embers stay
sparse. No region predicts spark positions; no retirements (additive only).