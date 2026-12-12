import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Procedural canvas textures (task t003).
//
// Everything is generated at startup on 2D canvases from fixed seeds: the
// textures never depend on ?seed= (layout and textures stay fixed, per
// discussion.md). Colour canvases are painted in sRGB and tagged
// SRGBColorSpace; height fields are converted to tangent-space normal maps
// (data textures keep NoColorSpace). All patterns tile, so repeat wrapping
// never shows a seam. Per-frame cost stays on the GPU; the only startup cost
// is a few hundred milliseconds of canvas work.
// ---------------------------------------------------------------------------

const TEX_SEED = 1337;

// --------------------------------------------------------------- noise utils

// Hash of an integer lattice point -> [0, 1). Deterministic, 32-bit mixed.
function latticeHash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 972897091);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// Value noise clusters around 0.5; spread it over the full range so the
// modulations it drives are actually visible.
const sharpen = (n, k) => clamp01((n - 0.5) * k + 0.5);

// Value noise on an integer lattice, periodic with periods px / py so the
// pattern tiles when x spans px and y spans py lattice cells.
function tileNoise(x, y, px, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = smooth(x - x0), fy = smooth(y - y0);
  const wx = (n) => ((n % px) + px) % px;
  const wy = (n) => ((n % py) + py) % py;
  const a = latticeHash(wx(x0), wy(y0), seed);
  const b = latticeHash(wx(x0 + 1), wy(y0), seed);
  const c = latticeHash(wx(x0), wy(y0 + 1), seed);
  const d = latticeHash(wx(x0 + 1), wy(y0 + 1), seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Fractal sum of tileNoise. x, y are in "texture" units (0..1 across the
// tile); px / py are the lattice periods over that span, so the result tiles.
function fbm(x, y, octaves, px, py, seed, gain = 0.5) {
  let sum = 0, amp = 1, tot = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileNoise(x * f, y * f, px * f, py * f, seed + o * 131);
    tot += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / tot;
}

// Small deterministic PRNG for feature placement (knots, stones).
function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------- height -> normal map

// Central differences over a wrapping height field -> tangent-space normal
// map canvas. strength scales the slope; the result encodes RGB = n * 0.5 + 0.5.
function heightToNormalCanvas(height, w, h, strength) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const at = (x, y) => height[(((y % h) + h) % h) * w + (((x % w) + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      img.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function rgbCanvas(w, h, fill) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  fill(img.data, w, h);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ------------------------------------------------------------------ log wall

// One log patch: u wraps the circumference once (so the contact grooves at
// u = 0.25 (top) and 0.75 (bottom), where the neighbouring row intersects,
// stay aligned), v runs along the log length. Grain, knots, weathering and
// the chinking shadow grooves, all tileable.
function makeLogTextures(size) {
  const w = size, h = size;
  const knots = [];
  const rng = mulberry(TEX_SEED + 7);
  for (let i = 0; i < 4; i++) {
    knots.push({ u: rng(), v: rng(), r: 0.022 + rng() * 0.028 });
  }

  const height = new Float32Array(w * h);
  const colorCanvas = rgbCanvas(w, h, (data) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w, v = (y + 0.5) / h;
        // Broad figure and fine grain streaks, stretched along the log.
        const grain = sharpen(fbm(u * 8, v * 3, 4, 8, 3, TEX_SEED + 11), 2.6);
        const fine = sharpen(fbm(u * 36, v * 8, 3, 36, 8, TEX_SEED + 29), 2.4);
        // Bark cracks: thin dark lines running ALONG the grain (fine across
        // the circumference u, slow along the length v).
        const crack = smooth(clamp01((fbm(u * 26, v * 3, 3, 26, 3, TEX_SEED + 73) - 0.62) * 7));
        // Weathering: slow grey patches (sun-bleached and dirtied bark).
        const weather = sharpen(fbm(u * 3, v * 2, 3, 3, 2, TEX_SEED + 47), 2.2);

        // Knots: dark core, surrounding ring, slight swell.
        let knotDark = 0, knotRing = 0, knotSwell = 0;
        for (const k of knots) {
          let du = u - k.u; du -= Math.round(du);
          let dv = v - k.v; dv -= Math.round(dv);
          const d = Math.sqrt(du * du * 1.7 + dv * dv) / k.r;
          if (d < 2.4) {
            const core = Math.max(0, 1 - d);
            knotDark += core * core;
            knotRing += Math.max(0, 1 - Math.abs(d - 1.25) * 1.8);
            knotSwell += Math.max(0, 1 - d * 0.55);
          }
        }

        // Contact bands where the logs above and below press in (chinking).
        const dTop = u - 0.25, dBot = u - 0.75;
        const contact = Math.min(1,
          Math.exp(-(dTop * dTop) / 0.0009) + Math.exp(-(dBot * dBot) / 0.0009));

        let lum = (0.68 + 0.44 * grain) * (0.82 + 0.26 * fine);
        lum *= 0.80 + 0.38 * weather;
        lum *= 1 - 0.42 * crack;
        lum *= 1 - 0.55 * Math.min(1, knotDark);
        lum *= 1 - 0.25 * Math.min(1, knotRing);
        lum *= 1 - 0.6 * contact;
        const i = (y * w + x) * 4;
        data[i] = Math.min(255, 100 * lum);
        data[i + 1] = Math.min(255, 71 * lum * (0.96 + 0.08 * weather));
        data[i + 2] = Math.min(255, 45 * lum);
        data[i + 3] = 255;

        height[y * w + x] =
          0.30 * fine + 0.24 * grain + 0.5 * Math.min(1.4, knotSwell) -
          0.16 * Math.min(1, knotRing) - 0.5 * crack - 1.2 * contact +
          0.14 * (weather - 0.5);
      }
    }
  });

  return { colorCanvas, normalCanvas: heightToNormalCanvas(height, w, h, 3.2) };
}

// ---------------------------------------------------------------- fieldstone

// Tileable Worley fieldstone: jittered grid cells, each a stone with its own
// tint and a domed height; thin recessed mortar joints between them.
function makeStoneTextures(size, cells) {
  const w = size, h = size;
  const N = cells;
  // Feature point of cell (i, j), jittered inside the cell, tileable.
  const point = (i, j) => {
    const wx = ((i % N) + N) % N, wy = ((j % N) + N) % N;
    return [i + 0.18 + 0.64 * latticeHash(wx, wy, TEX_SEED + 3),
            j + 0.18 + 0.64 * latticeHash(wx, wy, TEX_SEED + 5)];
  };

  const height = new Float32Array(w * h);
  const colorCanvas = rgbCanvas(w, h, (data) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = ((x + 0.5) / w) * N, py = ((y + 0.5) / h) * N;
        const ci = Math.floor(px), cj = Math.floor(py);
        let f1 = 9, f2 = 9, bestI = 0, bestJ = 0;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const [qx, qy] = point(ci + di, cj + dj);
            const d = Math.hypot(qx - px, qy - py);
            if (d < f1) { f2 = f1; f1 = d; bestI = ci + di; bestJ = cj + dj; }
            else if (d < f2) f2 = d;
          }
        }
        const edge = f2 - f1;                       // 0 at a joint
        const joint = clamp01((0.06 - edge) / 0.035); // 1 inside the mortar
        const tint = latticeHash(((bestI % N) + N) % N, ((bestJ % N) + N) % N, TEX_SEED + 9);
        const speck = fbm(((x + 0.5) / w) * 22, ((y + 0.5) / h) * 22, 3, 22, 22, TEX_SEED + 13);

        // Stone: grey-brown family, per-stone tint and speckle.
        const stoneLum = (0.72 + 0.5 * tint) * (0.82 + 0.36 * speck);
        let r = 118 * stoneLum, g = 108 * stoneLum, b = 96 * stoneLum;
        // Mortar: lighter warm grey, rougher.
        const mortarLum = 0.8 + 0.4 * fbm(((x + 0.5) / w) * 40, ((y + 0.5) / h) * 40, 2, 40, 40, TEX_SEED + 17);
        r = r + (128 * mortarLum - r) * joint;
        g = g + (117 * mortarLum - g) * joint;
        b = b + (101 * mortarLum - b) * joint;
        const i = (y * w + x) * 4;
        data[i] = Math.min(255, r);
        data[i + 1] = Math.min(255, g);
        data[i + 2] = Math.min(255, b);
        data[i + 3] = 255;

        // Height: domed stones, recessed rough mortar.
        const dome = Math.sqrt(Math.max(0, 1 - Math.pow(f1 / 0.62, 2)));
        height[y * w + x] =
          dome * (1 - joint) * 0.9 - joint * 0.45 +
          (speck - 0.5) * 0.14 * (1 - joint) + (mortarLum - 0.5) * 0.1 * joint;
      }
    }
  });

  return { colorCanvas, normalCanvas: heightToNormalCanvas(height, w, h, 2.2) };
}

// --------------------------------------------------------------------- timber

// Heavy-beam timber: long grain streaks along u, a knot or two, weathering.
function makeTimberTextures(size) {
  const w = size, h = size;
  const rng = mulberry(TEX_SEED + 23);
  const knots = [];
  for (let i = 0; i < 2; i++) knots.push({ u: rng(), v: rng(), r: 0.03 + rng() * 0.03 });

  const height = new Float32Array(w * h);
  const colorCanvas = rgbCanvas(w, h, (data) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w, v = (y + 0.5) / h;
        const streak = sharpen(fbm(u * 3, v * 16, 4, 3, 16, TEX_SEED + 31), 2.6);
        const fine = sharpen(fbm(u * 7, v * 42, 2, 7, 42, TEX_SEED + 37), 3.0);
        const weather = sharpen(fbm(u * 2, v * 3, 3, 2, 3, TEX_SEED + 41), 2.2);
        let knotDark = 0, knotSwell = 0;
        for (const k of knots) {
          let du = u - k.u; du -= Math.round(du);
          let dv = v - k.v; dv -= Math.round(dv);
          const d = Math.sqrt(du * du * 2.2 + dv * dv) / k.r;
          if (d < 2.2) {
            knotDark += Math.max(0, 1 - d) ** 2;
            knotSwell += Math.max(0, 1 - d * 0.6);
          }
        }
        let lum = (0.66 + 0.44 * streak) * (0.84 + 0.24 * fine);
        lum *= 0.78 + 0.44 * weather;
        lum *= 1 - 0.5 * Math.min(1, knotDark);
        const i = (y * w + x) * 4;
        data[i] = Math.min(255, 92 * lum);
        data[i + 1] = Math.min(255, 64 * lum);
        data[i + 2] = Math.min(255, 38 * lum);
        data[i + 3] = 255;
        height[y * w + x] =
          0.3 * fine + 0.25 * streak + 0.4 * Math.min(1.3, knotSwell) +
          0.1 * (weather - 0.5);
      }
    }
  });
  return { colorCanvas, normalCanvas: heightToNormalCanvas(height, w, h, 2.2) };
}

// ----------------------------------------------------------------------- iron

// Dark wrought iron: mottled grey with faint rust blooms and scratch glints.
function makeIronTexture(size) {
  const w = size, h = size;
  return rgbCanvas(w, h, (data) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w, v = (y + 0.5) / h;
        const mottle = fbm(u * 9, v * 9, 4, 9, 9, TEX_SEED + 53);
        const rust = clamp01((fbm(u * 4, v * 4, 3, 4, 4, TEX_SEED + 59) - 0.62) * 4);
        const scratch = fbm(u * 30, v * 3, 2, 30, 3, TEX_SEED + 61);
        const lum = 0.62 + 0.55 * mottle + 0.1 * (scratch - 0.5);
        const i = (y * w + x) * 4;
        data[i] = Math.min(255, 58 * lum + 46 * rust);
        data[i + 1] = Math.min(255, 58 * lum + 22 * rust);
        data[i + 2] = Math.min(255, 64 * lum);
        data[i + 3] = 255;
      }
    }
  });
}

// ----------------------------------------------------------------------- soot

// Soot-blackened firebox back: near-black with grey-brown mottling and
// upward streaks where smoke has rolled past.
function makeSootTexture(size) {
  const w = size, h = size;
  return rgbCanvas(w, h, (data) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w, v = (y + 0.5) / h;
        const mottle = fbm(u * 8, v * 4, 4, 8, 4, TEX_SEED + 67);
        const streak = fbm(u * 18, v * 2, 3, 18, 2, TEX_SEED + 71);
        const lum = 0.35 + 0.75 * mottle * (0.6 + 0.6 * streak);
        const i = (y * w + x) * 4;
        data[i] = Math.min(255, 16 * lum + 8);
        data[i + 1] = Math.min(255, 13 * lum + 6);
        data[i + 2] = Math.min(255, 11 * lum + 5);
        data[i + 3] = 255;
      }
    }
  });
}

// ------------------------------------------------------------------- assembly

function toTexture(canvas, { srgb = false, aniso = 1 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Builds every cabin texture once. Returns plain {map, normalMap} texture
// pairs; the caller clones and sets repeat/offset per surface (a clone shares
// the canvas source, so this stays cheap).
export function buildCabinTextures(maxAnisotropy = 1) {
  const opt = { aniso: maxAnisotropy };
  const log = makeLogTextures(512);
  const stone = makeStoneTextures(512, 8);
  const timber = makeTimberTextures(256);
  return {
    log: {
      map: toTexture(log.colorCanvas, { srgb: true, ...opt }),
      normalMap: toTexture(log.normalCanvas, opt),
    },
    stone: {
      map: toTexture(stone.colorCanvas, { srgb: true, ...opt }),
      normalMap: toTexture(stone.normalCanvas, opt),
    },
    timber: {
      map: toTexture(timber.colorCanvas, { srgb: true, ...opt }),
      normalMap: toTexture(timber.normalCanvas, opt),
    },
    iron: { map: toTexture(makeIronTexture(256), { srgb: true, ...opt }) },
    soot: { map: toTexture(makeSootTexture(256), { srgb: true, ...opt }) },
  };
}