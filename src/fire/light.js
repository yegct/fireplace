import * as THREE from 'three';
import { CONFIG } from '../config.js';

// ---------------------------------------------------------------------------
// The fire as a light source (task t008, DESIGN.md §5.6).
//
// Two warm point lights stand in for the fire:
//
//   - the deep light, low inside the firebox behind the logs. It is the
//     shadow caster: the logs and the grate throw their shadows forward
//     through the opening onto the firebox floor, the hearth and the
//     mantel underside, and they dance as the flames (and the flicker) move.
//   - the mouth light, at the firebox opening under the mantel. A light
//     behind the mantel's front plane cannot light that face at all
//     (NdotL < 0), so this one sits just in front of the opening to carry
//     the fire's warm light onto the mantel front, the stone surround, the
//     hearth and out into the room (the walls beside the fireplace).
//
// Intensity comes from a low-frequency readback of the downsampled flame
// target (the sim's 64x48 stats readback — the same mean brightness
// window.__demo.fireBrightness() reports) times a multi-octave flicker,
// scaled by H: three logs flood the room, one log leaves the corners dark.
// The colour runs from a pale amber (dying) to a deep gold (roaring) —
// yellower when hotter.
//
// The room never goes black: a weak cool ambient plus a cool moonlight
// fill from the window side. The window's own outdoor fill is emissive and
// stays cool regardless of the fire (the real outdoors arrives in t009).
//
// Shadows: PCF shadow maps. The deep light casts the log/grate shadows across
// the hearth and surround; the mouth light (t012) casts the sign's soft shadow
// onto the breast above it. The chimney breast itself deliberately does not
// cast (otherwise it would block every ray from the firebox lights to the
// walls beside it, and the design wants the shell firelit). Everything
// structural receives.
// ---------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;

// Multi-octave flicker: incommensurate frequencies so the pattern never
// repeats and two samples 2.5 s apart always differ. Returns ~0.78..1.22.
function flickerAt(t, phase) {
  return 1
    + 0.050 * Math.sin(TWO_PI * 0.30 * t + phase * 0.7)        // slow breath
    + 0.100 * Math.sin(TWO_PI * 1.10 * t + phase)              // ~1.1 Hz sway
    + 0.060 * Math.sin(TWO_PI * 2.02 * t + phase * 1.7 + 1.3)  // ~2 Hz lap
    + 0.035 * Math.sin(TWO_PI * 3.71 * t + phase * 2.9 + 4.1); // fast crackle
}

export function createFireLight(scene, renderer, { firebox, grate, fireSim }) {
  const L = CONFIG.light;
  const fbCx = (firebox.x0 + firebox.x1) / 2;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // the only type that works here

  // Deep light: behind/above the logs, the shadow caster. It sits low and
  // deep (just above the grate, behind the back rail) so the rays through
  // the log tops leave the opening shallow enough to land their shadows on
  // the hearth slab in front, not only on the firebox floor.
  const deep = new THREE.PointLight(0xffffff, 0, 0, 2);
  deep.position.set(fbCx, firebox.y0 + 0.56, grate.midZ - 0.21);
  deep.castShadow = true;
  deep.shadow.mapSize.setScalar(L.shadowMapSize);
  deep.shadow.camera.near = 0.02; // logs sit centimetres from this light
  deep.shadow.camera.far = 7.0;
  deep.shadow.bias = -0.004;
  deep.shadow.normalBias = 0.03; // thin grate bars must not acne
  deep.name = 'fire-light-deep';

  // Mouth light: at the opening, under the mantel. It is split in two so the
  // sign's shadow reads soft (t012): the shadow-casting main carries
  // (1 - fillShare) of the fire's mouth output, and a shadowless fill of the
  // same colour and flicker carries the rest. Elsewhere the two sum to the
  // one light; inside the sign's shadow only the fill remains, so the breast
  // dims warmly instead of dropping to the cool room fill. Being the only
  // fire light in FRONT of the hanging sign, this pair is what throws the
  // sign's soft shadow onto the breast stone above it; the log/grate shadows
  // the main adds fall inside the dark firebox.
  const mouth = new THREE.PointLight(0xffffff, 0, 0, 2);
  mouth.position.set(fbCx, firebox.y1 - 0.42, firebox.frontZ + 0.38);
  mouth.name = 'fire-light-mouth';
  mouth.castShadow = true;
  mouth.shadow.mapSize.setScalar(L.mouthShadowMapSize);
  mouth.shadow.camera.near = 0.05;
  mouth.shadow.camera.far = 8.0;
  mouth.shadow.bias = -0.003;
  mouth.shadow.normalBias = 0.02;
  mouth.shadow.radius = L.mouthShadowRadius;

  const mouthFill = new THREE.PointLight(0xffffff, 0, 0, 2);
  mouthFill.position.copy(mouth.position);
  mouthFill.name = 'fire-light-mouth-fill';

  // Weak cool fill: ambient floor + moonlight from the window side (upper
  // right), so the room never goes fully black and, with no fire, the
  // window reads brighter than the room.
  const ambient = new THREE.AmbientLight(L.ambientColor, L.ambientIntensity);
  ambient.name = 'cool-ambient';
  const moon = new THREE.DirectionalLight(0x91b1d6, L.moonlightIntensity);
  moon.position.set(5, 3.5, 3); // window side, high
  moon.name = 'moonlight-fill';

  scene.add(deep, mouth, mouthFill, ambient, moon);

  const coolColor = new THREE.Color(L.fireColorCool);
  const hotColor = new THREE.Color(L.fireColorHot);
  const current = new THREE.Color();

  // Drive state.
  let readback = 0;          // last downsampled flame-target brightness
  let lastReadAt = -Infinity;
  let H = 0;
  let intensityDeep = 0;
  let intensityMouth = 0;
  let glowLevel = 0;         // intensity envelope, for the snow's fire glow

  // One update per rendered frame. The readback is a GPU sync, so it runs
  // at most every `readbackEverySeconds` of *simulated* time: under
  // harness=1 simTime is frozen between step() calls, so a long step()
  // costs exactly one readback, and in real time it runs a few times a
  // second (low-frequency, per §5.6).
  function update(simTime, heat) {
    H = heat;
    if (simTime - lastReadAt >= L.readbackEverySeconds) {
      readback = fireSim.info().meanTemp;
      lastReadAt = simTime;
    }
    // Flame output relative to the reference brightness, clamped so a dead
    // fire keeps a faint ember light and a flare cannot spike without bound.
    const flameNorm = Math.min(
      Math.max(readback / L.readbackRef, L.flameFloor), L.flameCeiling);
    // Scaled by H: one log leaves the corners dark, three flood the room.
    const heatScale = L.heatFloor + (1 - L.heatFloor) * H;
    const env = heatScale * flameNorm;
    glowLevel = env;

    const fDeep = flickerAt(simTime, 0.0);
    const fMouth = flickerAt(simTime, 2.1);
    intensityDeep = L.deepCandela * env * fDeep;
    intensityMouth = L.mouthCandela * env * fMouth;
    deep.intensity = intensityDeep;
    // The mouth's two halves share one flicker and colour (t012): the
    // shadow-casting main plus the shadowless fill sum to the old single
    // light everywhere outside the sign's shadow.
    mouth.intensity = intensityMouth * (1 - L.mouthFillShare);
    mouthFill.intensity = intensityMouth * L.mouthFillShare;

    // Yellower when hotter: pale amber at the dying end, deep gold roaring.
    const ct = Math.min(Math.max((H - 0.08) / 0.85, 0), 1);
    current.copy(coolColor).lerp(hotColor, ct);
    deep.color.copy(current);
    mouth.color.copy(current);
    mouthFill.color.copy(current);
  }

  // ------------------------------------------------------------- info
  // Shadow map sizes are live so the quality ladder (t016) can shrink them
  // (a ladder step disposes the map; r187's WebGLShadowMap recreates it at
  // the new size when shadow.map is null) or turn shadows off entirely. The
  // fire keeps burning at every tier — only the shadows follow the ladder.
  let deepSize = L.shadowMapSize;
  let mouthSize = L.mouthShadowMapSize;

  function setShadowMapSize(size) {
    const s = Math.max(0, Math.round(size));
    if (s === 0) {
      deep.castShadow = false;
      mouth.castShadow = false;
      deepSize = 0;
      mouthSize = 0;
      return;
    }
    const dm = Math.max(128, s);
    const mm = Math.max(128, Math.min(L.mouthShadowMapSize, s >> 1));
    if (dm !== deepSize) {
      deep.shadow.mapSize.setScalar(dm);
      if (deep.shadow.map) { deep.shadow.map.dispose(); deep.shadow.map = null; }
      deepSize = dm;
    }
    if (mm !== mouthSize) {
      mouth.shadow.mapSize.setScalar(mm);
      if (mouth.shadow.map) { mouth.shadow.map.dispose(); mouth.shadow.map = null; }
      mouthSize = mm;
    }
    deep.castShadow = true;
    mouth.castShadow = true;
  }
  // `name` matches exactly, or as a prefix when it ends in '-' (the logs
  // are named log-0, log-1, log-2; the spark Points share the prefix but
  // are not meshes, so the isMesh test keeps them out).
  function sceneFlag(name, prop) {
    const prefix = name.endsWith('-');
    let found = false, ok = true;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const hit = prefix ? o.name.startsWith(name) : o.name === name;
      if (hit) {
        found = true;
        if (!o[prop]) ok = false;
      }
    });
    return found && ok;
  }

  function info() {
    return {
      fireIntensity: intensityDeep,
      mouthIntensity: intensityMouth,
      mouthFillIntensity: mouthFill.intensity,
      // Working-space (linear) components of the fire light's colour.
      fireColor: [current.r, current.g, current.b],
      ambientIntensity: ambient.intensity,
      moonlightIntensity: moon.intensity,
      shadowEnabled: renderer.shadowMap.enabled && deep.castShadow,
      mouthCastShadow: mouth.castShadow,
      logsCastShadow: sceneFlag('log-', 'castShadow'),
      surfacesReceiveShadow:
        sceneFlag('hearth', 'receiveShadow')
        && sceneFlag('wall', 'receiveShadow')
        && sceneFlag('breast', 'receiveShadow')
        && sceneFlag('mantel', 'receiveShadow'),
      // Extras for tuning/probing.
      H,
      readback,
      deepPosition: [deep.position.x, deep.position.y, deep.position.z],
      mouthPosition: [mouth.position.x, mouth.position.y, mouth.position.z],
    };
  }

  return { deep, mouth, ambient, moon, update, info, setShadowMapSize,
           // The deep light's current shadow map size (0 = shadows off).
           get shadowMapSize() { return deepSize; },
           // The fire's light envelope (readback x flicker-free heat scale,
           // 0..~2.4): what the snow's faint firelight glow follows (t011).
           get glow() { return glowLevel; } };
}