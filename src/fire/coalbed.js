import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { buildSeamTexture, noise3 } from './logtextures.js';

// ---------------------------------------------------------------------------
// The ash and coal bed (task t007, DESIGN.md §5.4/§5.5): a persistent glowing
// pile at the bottom of the firebox. Spent logs collapse into it; its glow
// follows H while the fire lives and, with no logs, fades over a minute or two
// to a faint ember shimmer that never reaches zero (slow multi-sine shimmer
// on the emissive). The sim's "bed whisper" emitter (main.js) keeps a last
// flicker of deep-red flame at the bed while it is warm.
// ---------------------------------------------------------------------------

export function createCoalBed(scene, firebox, grate) {
  const C = CONFIG.fire.coalBed;
  const cx = (firebox.x0 + firebox.x1) / 2;
  const w = (grate.x1 - grate.x0) + 0.55;

  // The mound: a squashed, noise-displaced sphere sunk into the ash floor,
  // with the char-seam texture as its glowing crack network.
  const geo = new THREE.SphereGeometry(1, 28, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise3(x * 2.3 + 4.1, y * 3.1, z * 2.7, 77) * 0.6
      + noise3(x * 5.7, y * 6.3 + 2.2, z * 5.1, 91) * 0.4;
    const s = 1 + (n - 0.45) * 0.40;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geo.computeVertexNormals();

  const seam = buildSeamTexture();
  seam.repeat.set(4, 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x150e08,
    roughness: 1.0,
    metalness: 0,
    emissive: new THREE.Color(0xff4a10),
    emissiveMap: seam,
    emissiveIntensity: 0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(w / 2, 0.075, 0.17);
  mesh.position.set(cx, firebox.y0 - 0.02, grate.midZ);
  mesh.name = 'coal-bed';
  mesh.receiveShadow = true;
  scene.add(mesh);

  // A few coal chunks on the mound for an irregular silhouette. They glow
  // evenly (a coal's crust is thin): their own material, no crack map, so a
  // chunk never reads as a black lump against the flames.
  const chunkMat = mat.clone();
  chunkMat.emissiveMap = null;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.7;
    const r = 0.035 + (i % 3) * 0.012;
    const cg = new THREE.SphereGeometry(r, 10, 7);
    const cp = cg.attributes.position;
    for (let k = 0; k < cp.count; k++) {
      const n = noise3(cp.getX(k) * 30 + i, cp.getY(k) * 30, cp.getZ(k) * 30, 131 + i);
      const s = 1 + (n - 0.5) * 0.5;
      cp.setXYZ(k, cp.getX(k) * s, cp.getY(k) * s, cp.getZ(k) * s);
    }
    cg.computeVertexNormals();
    const chunk = new THREE.Mesh(cg, chunkMat);
    chunk.position.set(
      cx + Math.cos(a) * w * 0.32,
      firebox.y0 + 0.018 + (i % 2) * 0.012,
      grate.midZ + Math.sin(a) * 0.09);
    chunk.name = 'coal-chunk';
    scene.add(chunk);
  }

  let glow = 0.3;

  function step(dt, H, t) {
    const target = C.emberFloor + C.hGain * H;
    const tau = target > glow ? C.riseTauSeconds : C.fallTauSeconds;
    glow += (target - glow) * (1 - Math.exp(-dt / tau));
    // Ember shimmer: slow sines, never zero.
    const shimmer = 0.82 + 0.13 * Math.sin(t * 0.9) + 0.07 * Math.sin(t * 2.31 + 1.3);
    const glowI = (0.3 + 2.4 * glow) * shimmer;
    mat.emissiveIntensity = glowI;
    chunkMat.emissiveIntensity = glowI * 1.15;
  }

  function feed(amount) {
    glow = Math.min(1.2, glow + amount);
  }

  return {
    mesh,
    step,
    feed,
    point: () => ({ x: cx, y: firebox.y0 + 0.13, z: grate.midZ }),
    get glow() { return glow; },
    set(v) { glow = v; },
  };
}