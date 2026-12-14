// ---------------------------------------------------------------------------
// The sign's canvas textures (task t012): the weathered plank wood, the
// "Merry Christmas" lettering painted over it and hand-distressed, and the
// twisted hemp of the rope hangers. All drawn at startup on 2D canvases from
// fixed seeds -- the textures never depend on ?seed= (discussion.md).
// ---------------------------------------------------------------------------

const TEX_SEED = 1225; // fixed: textures stay identical across seeds

// --------------------------------------------------------------- noise utils
// Compact value noise (the sign texture does not tile, so no wrap handling).

function latticeHash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 972897091);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sharpen = (n, k) => clamp01((n - 0.5) * k + 0.5);

function vnoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = smooth(x - x0), fy = smooth(y - y0);
  const a = latticeHash(x0, y0, seed);
  const b = latticeHash(x0 + 1, y0, seed);
  const c = latticeHash(x0, y0 + 1, seed);
  const d = latticeHash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(x, y, octaves, seed) {
  let sum = 0, amp = 1, tot = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * f, y * f, seed + o * 131);
    tot += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / tot;
}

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

// ------------------------------------------------------------- wood surface
// Weathered plank wood: grain streaks along the length, slow grey weathering,
// a knot or two, hairline cracks, worn darker edges. Painted per pixel so the
// exact same wood can be laid back over the lettering ("grain showing
// through the paint").

export function paintWoodCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const rnd = mulberry(TEX_SEED + 11);
  const knots = [];
  for (let i = 0; i < 2; i++) {
    knots.push({ u: 0.12 + rnd() * 0.76, v: 0.2 + rnd() * 0.6,
                 r: 0.016 + rnd() * 0.014 });
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, v = (y + 0.5) / h;
      const grain = sharpen(fbm(u * 2.6, v * 17, 4, TEX_SEED + 3), 2.5);
      const fine = sharpen(fbm(u * 8, v * 51, 2, TEX_SEED + 5), 2.2);
      const weather = sharpen(fbm(u * 2.2, v * 2.6, 3, TEX_SEED + 7), 2.0);
      // Hairline cracks running along the grain.
      const crack = smooth(clamp01((fbm(u * 1.7, v * 5.5, 3, TEX_SEED + 9) - 0.68) * 6));
      // Worn, darker edges (the plank has handled weather).
      const edge = Math.max(
        clamp01((0.035 - Math.min(u, 1 - u)) / 0.035),
        clamp01((0.07 - Math.min(v, 1 - v)) / 0.07));
      let knotDark = 0, knotRing = 0;
      for (const k of knots) {
        const du = u - k.u, dv = (v - k.v) * (h / w) * 2.6;
        const d = Math.sqrt(du * du + dv * dv) / k.r;
        if (d < 2.2) {
          knotDark += Math.max(0, 1 - d) ** 2;
          knotRing += Math.max(0, 1 - Math.abs(d - 1.2) * 1.7);
        }
      }
      let lum = (0.56 + 0.56 * grain) * (0.82 + 0.28 * fine);
      lum *= 0.70 + 0.58 * weather;
      lum *= 1 - 0.45 * crack;
      lum *= 1 - 0.55 * Math.min(1, knotDark);
      lum *= 1 - 0.22 * Math.min(1, knotRing);
      lum *= 1 - 0.30 * edge;
      // Weathered brown, greyer where the weathering is high. The base is a
      // fairly light wood (t025): the plank hangs a metre above the fire's
      // mouth light, so its face only catches grazing light -- a darker base
      // read as a dark rectangle in the default view (DESIGN.md §8 wants a
      // legible sign that shows the fire's light). The dark lettering paint
      // over it carries the contrast.
      const grey = (weather - 0.5) * 26;
      const i = (y * w + x) * 4;
      img.data[i] = Math.min(255, 168 * lum + grey);
      img.data[i + 1] = Math.min(255, 132 * lum + grey * 0.9);
      img.data[i + 2] = Math.min(255, 93 * lum + grey * 0.7);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ---------------------------------------------------------- lettering layer
// "Merry" / "Christmas" in a generic serif stack, drawn to their own canvas
// and eroded there (paint wear: specks plus streaks along the grain), so the
// erosion only ever takes paint, never wood.

const SERIF_STACK =
  '"Palatino Linotype", "Book Antiqua", Palatino, "URW Palladio L", P052, ' +
  '"Nimbus Roman", "Liberation Serif", "DejaVu Serif", serif';

export function paintLetteringCanvas(w, h, woodCanvas) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(woodCanvas, 0, 0);

  // Fit the lettering: both lines share the size of the wider fit, the two
  // lines centred with comfortable margins.
  const lines = ['Merry', 'Christmas'];
  const maxWidth = w * 0.82;
  let size = Math.round(h * 0.52);
  ctx.font = `700 ${size}px ${SERIF_STACK}`;
  let widest = 0;
  for (const s of lines) widest = Math.max(widest, ctx.measureText(s).width);
  if (widest > maxWidth) {
    size = Math.max(24, Math.floor(size * maxWidth / widest));
    ctx.font = `700 ${size}px ${SERIF_STACK}`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineY = [h * 0.295, h * 0.715];

  // Paint layer on its own canvas so it can be eroded independently.
  const paint = document.createElement('canvas');
  paint.width = w;
  paint.height = h;
  const pctx = paint.getContext('2d');
  pctx.font = `700 ${size}px ${SERIF_STACK}`;
  pctx.textAlign = 'center';
  pctx.textBaseline = 'middle';
  // Aged near-black paint, a touch warm.
  pctx.fillStyle = '#231a11';
  lines.forEach((s, i) => pctx.fillText(s, w / 2, lineY[i]));

  // Hand-distress the paint: specks of worn-through paint and thin streaks
  // where the grain has eaten into it.
  const rnd = mulberry(TEX_SEED + 23);
  pctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * w, y = rnd() * h;
    const r = 0.4 + rnd() * 2.1;
    pctx.globalAlpha = 0.25 + rnd() * 0.75;
    pctx.beginPath();
    pctx.arc(x, y, r, 0, Math.PI * 2);
    pctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, y = rnd() * h;
    const rx = 5 + rnd() * 24, ry = 0.4 + rnd() * 1.4;
    pctx.globalAlpha = 0.2 + rnd() * 0.5;
    pctx.beginPath();
    pctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pctx.fill();
  }
  // A few larger chips, mostly near the lower half (wear runs downhill).
  for (let i = 0; i < 24; i++) {
    const x = rnd() * w, y = h * (0.3 + 0.7 * rnd());
    pctx.globalAlpha = 0.5 + rnd() * 0.5;
    pctx.beginPath();
    pctx.ellipse(x, y, 2 + rnd() * 4, 1.5 + rnd() * 3, rnd() * Math.PI, 0, Math.PI * 2);
    pctx.fill();
  }
  pctx.globalAlpha = 1;
  pctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(paint, 0, 0);

  // Grain showing through the paint: lay the wood back over everything at
  // low alpha, then a few darker scratches and a worn edge shade.
  ctx.globalAlpha = 0.2;
  ctx.drawImage(woodCanvas, 0, 0);
  ctx.globalAlpha = 1;
  const rnd2 = mulberry(TEX_SEED + 31);
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.35)';
  for (let i = 0; i < 7; i++) {
    ctx.globalAlpha = 0.12 + rnd2() * 0.2;
    ctx.lineWidth = 0.6 + rnd2() * 1.1;
    const y0 = rnd2() * h;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= w; x += w / 8) {
      ctx.lineTo(x, y0 + (rnd2() - 0.5) * 6);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return { canvas, size, lines: lines.length };
}

// --------------------------------------------------------------- rope hanger
// Twisted hemp: diagonal dark grooves and light ridges across a tan base.
// The cylinder's v runs along the rope, so a tight v repeat reads as twist.

export function makeRopeTexture() {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  // Lighter hemp than a shadowed cord (t025): the hangers sit against the
  // dark breast stone and have to stay discernible at the default camera.
  ctx.fillStyle = '#a5865a';
  ctx.fillRect(0, 0, s, s);
  const rnd = mulberry(TEX_SEED + 41);
  // One diagonal family of twist grooves with a light ridge beside each:
  // period 8 divides the 64 px width, so the u seam (circumference wrap)
  // matches exactly.
  for (let i = -64; i < 128; i += 8) {
    ctx.strokeStyle = 'rgba(58, 43, 26, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(216, 188, 140, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 68, 64);
    ctx.stroke();
  }
  // Fibre speckle.
  ctx.globalAlpha = 1;
  for (let i = 0; i < 500; i++) {
    const g = 120 + rnd() * 90;
    ctx.fillStyle = `rgba(${g}, ${g * 0.82}, ${g * 0.55}, ${0.1 + rnd() * 0.2})`;
    ctx.fillRect(rnd() * s, rnd() * s, 1, 1 + rnd() * 2);
  }
  return canvas;
}

// ------------------------------------------------------------------- the sign
