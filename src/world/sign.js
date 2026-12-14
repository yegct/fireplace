import * as THREE from 'three';
import { CONFIG } from '../config.js';
import {
  paintWoodCanvas, paintLetteringCanvas, makeRopeTexture,
} from './signtexture.js';

// ---------------------------------------------------------------------------
// The "Merry Christmas" sign (task t012, DESIGN.md §8).
//
// A weathered wooden plank on two short rope hangers, hung from iron hooks on
// the chimney breast above the mantel, centred over the firebox opening. The
// lettering is drawn at startup to a canvas texture in a generic serif stack
// (two lines: "Merry" / "Christmas" -- the layout that gives the larger, more
// legible lettering on a little sign), then hand-distressed: the paint layer
// is eroded with specks and grain streaks so the wood shows through, and the
// grain is re-laid over the whole face at low alpha.
//
// The plank and ropes receive the fire's warm light and cast shadows; the
// mouth fire light (in front of and below the sign) throws the sign's soft
// shadow up onto the breast stone. Motion: a damped pendulum about the hook
// line with small noisy forcing scaled by H (plus a faint always-on share --
// the flue draws even when cold), so the sign sways slightly more when the
// fire roars, with a little twist about the vertical on top.
//
// Textures are fixed (never ?seed= dependent); only the sway noise comes from
// the seeded stream, passed in by the caller.
// ---------------------------------------------------------------------------


export function createSign(scene, { firebox, rng, maxAnisotropy = 1 }) {
  const C = CONFIG.sign;
  const S = C.sway;

  const cx = (firebox.x0 + firebox.x1) / 2;

  // World placement: hooks on the breast just above the mantel, plank
  // hanging in front of the stone, centred over the firebox opening.
  const hookY = 2.61;
  const hookZ = 0.42;
  const plankDrop = 0.505;   // hook line to plank centre
  const plankZ = 0.075;      // plank centre, local to the hook line

  const group = new THREE.Group();
  group.name = 'sign';
  group.position.set(cx, hookY, hookZ);
  scene.add(group);

  // Textures: the wood alone (sides/back/edges) and the lettered face.
  const tw = C.textureWidth, th = C.textureHeight;
  const woodCanvas = paintWoodCanvas(tw, th);
  const lettering = paintLetteringCanvas(tw, th, woodCanvas);
  const woodTex = new THREE.CanvasTexture(woodCanvas);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.anisotropy = maxAnisotropy;
  const faceTex = new THREE.CanvasTexture(lettering.canvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = maxAnisotropy;

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex, roughness: 0.92, metalness: 0.0,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex, roughness: 0.88, metalness: 0.0,
  });

  // The plank: lettering on the front (+z), weathered wood elsewhere.
  const plankGeo = new THREE.BoxGeometry(C.width, C.height, C.thickness);
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z.
  const plank = new THREE.Mesh(plankGeo,
    [woodMat, woodMat, woodMat, woodMat, faceMat, woodMat]);
  plank.position.set(0, -plankDrop, plankZ);
  plank.name = 'sign-plank';
  plank.castShadow = true;
  plank.receiveShadow = true;
  group.add(plank);

  // Iron hooks the ropes hang from (naled in the breast, on the pivot line so
  // they do not move when the sign sways).
  const hookMat = new THREE.MeshStandardMaterial({
    color: 0x2b2622, roughness: 0.55, metalness: 0.5,
  });
  const hookGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8);
  hookGeo.rotateX(Math.PI / 2); // along z, out of the stone
  const hangers = [];
  const ropeTex = new THREE.CanvasTexture(makeRopeTexture());
  ropeTex.colorSpace = THREE.SRGBColorSpace;
  ropeTex.wrapS = ropeTex.wrapT = THREE.RepeatWrapping;
  ropeTex.anisotropy = maxAnisotropy;
  const ropeMat = new THREE.MeshStandardMaterial({
    map: ropeTex, roughness: 1.0, metalness: 0.0,
  });

  for (const side of [-1, 1]) {
    const hook = new THREE.Mesh(hookGeo, hookMat);
    hook.position.set(side * 0.40, 0, 0.0);
    hook.name = 'sign-hook';
    group.add(hook);

    // Rope from just below the hook tip down to the plank's top corner.
    const top = new THREE.Vector3(side * 0.40, -0.015, 0.045);
    const bottom = new THREE.Vector3(side * 0.455, -plankDrop + C.height / 2, plankZ);
    const dir = bottom.clone().sub(top);
    const len = dir.length();
    // Twist pitch ~5 cm along the rope (both hangers share the length).
    ropeTex.repeat.set(1, Math.max(2, Math.round(len / 0.05)));
    // A little thicker than a bare hemp cord (t025): at the default camera the
    // rope has to read as a hanger, not a hair.
    const ropeGeo = new THREE.CylinderGeometry(0.014, 0.014, len, 8);
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.position.copy(top).addScaledVector(dir, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    rope.name = 'sign-rope';
    rope.castShadow = true;
    rope.receiveShadow = true;
    group.add(rope);
    hangers.push(rope);
  }

  // ------------------------------------------------------------- the sway
  // Damped pendulum about the hook line (rotation.x swings the plank toward
  // and away from the wall) plus a smaller twist about the vertical. The
  // forcing is smooth seeded noise -- a sum of incommensurate sines -- scaled
  // by H with a faint constant share (the flue draws even when cold).
  const phases = S.freqs.map(() => rng.range(0, Math.PI * 2));
  const twistPhases = S.freqs.map(() => rng.range(0, Math.PI * 2));
  const wSum = S.weights.reduce((a, b) => a + b, 0);
  const pendLen = plankDrop;
  const w0sq = S.gravity / pendLen;

  let time = 0;
  let theta = 0, omega = 0;
  let twist = 0, omegaT = 0;
  let amp = 0; // decaying peak-hold envelope of |theta|

  function noiseAt(t, ph) {
    let n = 0;
    for (let i = 0; i < S.freqs.length; i++) {
      n += S.weights[i] * Math.sin(Math.PI * 2 * S.freqs[i] * t + ph[i]);
    }
    return n / wSum;
  }

  function step(dt, H) {
    time += dt;
    const force = S.forceScale * (S.baseForce + S.hForce * H);
    omega += (-w0sq * Math.sin(theta) - S.damping * omega
              + force * noiseAt(time, phases)) * dt;
    theta += omega * dt;
    omegaT += (-w0sq * Math.sin(twist) - S.damping * omegaT
               + force * S.twistShare * noiseAt(time, twistPhases)) * dt;
    twist += omegaT * dt;
    amp = Math.max(Math.abs(theta), amp * Math.exp(-dt / S.ampDecaySeconds));
    group.rotation.x = theta;
    group.rotation.y = twist;
  }

  function info() {
    return {
      exists: true,
      hangers: hangers.length,
      text: 'Merry Christmas',
      lines: lettering.lines,
      texture: [tw, th],
      materialType: faceMat.type,
      castShadow: plank.castShadow === true,
      sway: { theta, amp },
    };
  }

  return {
    group,
    step,
    info,
    // Static world centre of the plank face (for the ?cam=sign preset).
    centerWorld: new THREE.Vector3(cx, hookY - plankDrop, hookZ + plankZ),
  };
}