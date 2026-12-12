// Procedural log textures (task t006, DESIGN.md §5.5): bark ridges, the
// blocky char-seam emissive map and the end-grain cap map, all canvas-generated
// at startup. Fixed seeds only — these never vary with ?seed.

import * as THREE from 'three';

// Fixed-seed value noise.
export function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function hash3(ix, iy, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263)
    ^ Math.imul(iz, 2246822519) ^ Math.imul(seed, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function noise3(x, y, z, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  let v = 0;
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const w = (i ? sx : 1 - sx) * (j ? sy : 1 - sy) * (k ? sz : 1 - sz);
        v += w * hash3(ix + i, iy + j, iz + k, seed);
      }
    }
  }
  return v;
}

function canvasTexture(cv) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Bark: ridges run along the log axis (texture v). The ridge noise is sampled
// on a circle in u so the pattern wraps seamlessly around the circumference.
export function buildBarkTexture() {
  const W = 256, H = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const dark = [50, 30, 16], light = [170, 118, 70];
  for (let py = 0; py < H; py++) {
    const v = py / H;
    for (let px = 0; px < W; px++) {
      const u = px / W;
      const cu = Math.cos(u * Math.PI * 2) * 1.9;
      const su = Math.sin(u * Math.PI * 2) * 1.9;
      let r = noise2(cu * 2.2 + 9.1, su * 2.2 + v * 0.4, 11) * 0.60
        + noise2(cu * 5.3 + 3.7, su * 5.3 + v * 1.1, 23) * 0.26;
      r += (noise2(u * 47.3, v * 23.7, 37) - 0.5) * 0.18; // fine grain
      r = Math.min(1, Math.max(0, r));
      const crack = r < 0.34 ? (0.34 - r) / 0.34 : 0; // deep dark cracks
      const t = Math.pow(r, 1.35);
      // A slow hue drift keeps neighbouring ridges from reading identical.
      const hue = noise2(u * 3.1 + 1.7, v * 2.3, 53) - 0.5;
      const k = (py * W + px) * 4;
      const dim = 1 - crack * 0.82;
      d[k] = (dark[0] + (light[0] - dark[0]) * t + hue * 26) * dim;
      d[k + 1] = (dark[1] + (light[1] - dark[1]) * t - hue * 8) * dim;
      d[k + 2] = (dark[2] + (light[2] - dark[2]) * t - hue * 12) * dim;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(cv);
}

// Char seams: blocky "alligator" cells with glowing edges, on black (used as
// an emissive map). The two edge columns share one x jitter and the two edge
// rows share one y jitter, so opposite tile edges match and the pattern tiles
// seamlessly in u and v. Per-cell stroke strength varies so the network reads
// irregular rather than as a grid.
export function buildSeamTexture() {
  const W = 256, H = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  const COLS = 7, ROWS = 5;
  const cw = W / COLS, ch = H / ROWS;
  const pt = (i, j) => {
    const gx = (i === 0 || i === COLS) ? hash2(0, j, 5) : hash2(i, j, 5);
    const gy = (j === 0 || j === ROWS) ? hash2(7, 0, 9) : hash2(7, j, 9);
    return [i * cw + (gx - 0.5) * cw * 0.8,
            j * ch + (gy - 0.5) * ch * 0.8];
  };

  // Faint interior glow in some cells.
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      if (hash2(i, j, 13) < 0.4) continue;
      const [cx, cy] = pt(i + 0.5, j + 0.5);
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.6);
      g.addColorStop(0, `rgba(255, 110, 25, ${0.08 + hash2(i, j, 17) * 0.10})`);
      g.addColorStop(1, 'rgba(255, 110, 25, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - cw * 0.7, cy - ch * 0.7, cw * 1.4, ch * 1.4);
    }
  }
  // The crack network: each grid edge becomes a jittered 3-point polyline
  // (blocky but wandering), with per-edge width, strength and occasional
  // missing seams so it reads as char, not as a grid.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const edges = [];
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i < COLS; i++) edges.push([pt(i, j), pt(i + 1, j)]);
  }
  for (let i = 0; i <= COLS; i++) {
    for (let j = 0; j < ROWS; j++) edges.push([pt(i, j), pt(i, j + 1)]);
  }
  edges.forEach(([a, b]) => {
    // Position-keyed hashes (not per-tile indices) so an edge landing on a
    // tile boundary cracks identically in every neighbouring tile.
    const ka = Math.round(a[0] * 7 + a[1] * 13), kb = Math.round(b[0] * 3 + b[1] * 11);
    const h = hash2(ka, kb, 29);
    if (h < 0.12) return; // incomplete crack
    const mx = (a[0] + b[0]) / 2 + (hash2(ka, kb + 1, 31) - 0.5) * (b[1] - a[1]) * 0.4;
    const my = (a[1] + b[1]) / 2 + (hash2(ka + 2, kb, 33) - 0.5) * (b[0] - a[0]) * 0.4;
    ctx.shadowColor = '#ff7a20';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.5 + h * 1.9;
    ctx.strokeStyle = `rgba(255, 116, 28, ${0.4 + h * 0.5})`;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(mx, my);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    if (h > 0.45) { // intermittent hot core
      ctx.shadowBlur = 0;
      ctx.lineWidth = 0.7 + h * 0.8;
      ctx.strokeStyle = `rgba(255, 214, 130, ${0.3 + h * 0.5})`;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  });
  return canvasTexture(cv);
}

// End grain for the cut caps: off-centre growth rings with radial cracks.
// Cap UVs span the unit circle, so the pattern is drawn in [0, 1]^2.
export function buildEndGrainTexture() {
  const W = 128, H = 128;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = px / W - 0.52, y = py / H - 0.48; // pith off-centre
      const r = Math.hypot(x, y) * 2;
      const wob = (noise2(px * 0.06, py * 0.06, 61) - 0.5) * 0.25;
      let ring = 0.5 + 0.5 * Math.sin((r + wob) * 34);
      ring = Math.pow(ring, 2.2);
      const crack = noise2(px * 0.09 + 40, py * 0.09, 67) > 0.72 ? 0.55 : 0;
      const t = 0.35 + ring * 0.5 - crack;
      const k = (py * W + px) * 4;
      d[k] = 128 * t + 52;
      d[k + 1] = 90 * t + 34;
      d[k + 2] = 55 * t + 20;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(cv);
}