import * as THREE from 'three';
import { buildCabinTextures } from './materials.js';
import { makePartRects } from './shellinfo.js';
import { buildWindow } from './window.js';

// ---------------------------------------------------------------------------
// Cabin shell blockout (task t002), with the procedural materials of t003.
//
// The DESIGN.md §3 composition as real geometry: log wall, floor, stone
// chimney breast with a deep soot-backed firebox, stone hearth, timber
// mantel, iron grate, window opening upper right (the real timber-framed,
// mullioned window with its offscreen outdoors view comes from window.js,
// task t009). The layout is authored in stage fractions (fx across the
// 16:9 frame, fy from the top) and converted to world units through the
// fixed camera (stageRect); info() projects it back for window.__demo.
// ---------------------------------------------------------------------------

// Stage-fraction layout of the §3 composition.
const FIREBOX = { cx: 0.40, cy: 0.59, w: 0.40, h: 0.43 }; // the opening
const WINDOW = { cx: 0.81, cy: 0.22, w: 0.26, h: 0.36 };

// World-space constants (metres; the stage is ~5.7 x 3.2 at the wall).
const BREAST_FRONT_Z = 0.4;    // how far the chimney breast protrudes
const FIREBOX_BACK_Z = -0.3;   // soot-blackened back of the deep firebox
const BREAST_TOP_Y = 2.9;      // above the frame top: headroom for the flue
const MANTEL_H = 0.32;         // heavy timber beam over the opening
const MANTEL_OVERHANG = 0.35;  // past the opening, clear of the window
const LOG_R = 0.24;            // wall log radius
const LOG_PITCH = 0.42;        // vertical spacing of the log rows
const LOG_HALF_LEN = 7;        // logs run wider than the frame
const HEARTH_TOP_Y = 0.14;

// World point on the plane z = planeZ that projects to the stage-fraction
// point (fx, fy). The camera has no roll or yaw, so the frustum slice at a
// fixed world z is a rectangle to within a sliver of pitch; callers min/max
// the corners (stageRect).
function stagePoint(camera, fx, fy, planeZ) {
  const v = new THREE.Vector3(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(camera);
  const dir = v.sub(camera.position);
  const t = (planeZ - camera.position.z) / dir.z;
  return camera.position.clone().addScaledVector(dir, t);
}

// World axis-aligned rectangle on the plane z = planeZ that projects to the
// stage-fraction rectangle f = {cx, cy, w, h} (cy from the top).
function stageRect(camera, f, planeZ) {
  const xs = [];
  const ys = [];
  for (const fx of [f.cx - f.w / 2, f.cx + f.w / 2]) {
    for (const fy of [f.cy - f.h / 2, f.cy + f.h / 2]) {
      const p = stagePoint(camera, fx, fy, planeZ);
      xs.push(p.x);
      ys.push(p.y);
    }
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs),
           y0: Math.min(...ys), y1: Math.max(...ys) };
}

export function buildCabin(scene, camera, renderer, seed = 0) {
  camera.updateMatrixWorld(true);
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  const root = new THREE.Group();
  root.name = 'cabin';
  scene.add(root);

  // ------------------------------------------------------------- materials
  // Procedural canvas textures (t003): the maps carry the colour, so material
  // colours stay white except where a part is deliberately tinted (hearth).
  const tex = buildCabinTextures(maxAnisotropy);

  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 1.0, metalness: 0.0, ...extra });

  // Clone a material whose textures tile once per UV unit; world scale is
  // baked into each mesh's UVs (scaleUVs) so every box face gets the same
  // tile size. Clones share the canvas source.
  function texturedMat(base, vOffset = 0) {
    const m = base.clone();
    const set = (t) => {
      if (!t) return t;
      const c = t.clone();
      c.repeat.set(1, 1);
      c.offset.y = vOffset;
      return c;
    };
    m.map = set(m.map);
    m.normalMap = set(m.normalMap);
    return m;
  }

  // Bake world-scale tiling into UVs: one tile covers tileM metres on every
  // face. `dims` lists the (width, height) in metres of each face group in
  // UV-attribute order (BoxGeometry: +x, -x, +y, -y, +z, -z; a plane has one).
  function scaleUVs(g, dims, tileM) {
    const uv = g.attributes.uv;
    const per = uv.count / dims.length;
    for (let f = 0; f < dims.length; f++) {
      for (let i = 0; i < per; i++) {
        const vi = f * per + i;
        uv.setXY(vi, uv.getX(vi) * dims[f][0] / tileM,
                     uv.getY(vi) * dims[f][1] / tileM);
      }
    }
    uv.needsUpdate = true;
  }

  const woodBase = (t, roughness, nScale) => mat(0xffffff, {
    map: t.map, normalMap: t.normalMap, roughness,
    normalScale: new THREE.Vector2(nScale, nScale),
  });
  const logBase = woodBase(tex.log, 0.92, 1.0);
  const stoneBase = woodBase(tex.stone, 0.95, 1.0);
  const timberBase = woodBase(tex.timber, 0.9, 0.7);
  const ironBase = mat(0xffffff, {
    map: tex.iron.map, metalness: 0.55, roughness: 0.55,
  });
  const sootBase = mat(0xffffff, { map: tex.soot.map, roughness: 1.0 });

  // Per-surface materials, cloned per part; references feed materialInfo().
  const logMat = logBase;                    // log rows clone below per length
  const chinkMat = mat(0x191108);      // dark backing between the logs
  // Stone: ~30 cm stones; hearth stones a shade darker and finer.
  const STONE_TILE = 2.4, HEARTH_TILE = 1.8, TIMBER_TILE = 0.9;
  const IRON_TILE = 0.5, SOOT_TILE = 0.8;
  const stoneFor = () => texturedMat(stoneBase);
  const hearthFor = () => {
    const m = texturedMat(stoneBase);
    // The hearth slab sits in the fire's shadow: stones read notably darker
    // than the breast (DESIGN.md §6 dark warm palette).
    m.color.set(0x6b6459);
    return m;
  };
  const timberFor = () => texturedMat(timberBase);
  const ironFor = () => texturedMat(ironBase);
  const sootFor = () => texturedMat(sootBase);

  let hearthMatUsed = null, mantelMatUsed = null, grateMatUsed = null,
      sootMatUsed = null, breastMatUsed = null;

  const boxInnerMat = mat(0x0a0705);   // firebox sides/top/floor
  const floorMat = mat(0x2b1e10);

  // ------------------------------------------------------------- geometry
  const boxCorners = []; // collected per named part for shellInfo()

  function box(x0, x1, y0, y1, z0, z1, material, name, tileM = 0) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = new THREE.BoxGeometry(w, h, d);
    if (tileM > 0) {
      // Face groups in UV order: +x, -x, +y, -y, +z, -z.
      scaleUVs(g, [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], tileM);
    }
    const m = new THREE.Mesh(g, material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.name = name || '';
    // The shell receives the fire's shadows (t008); only the logs and the
    // grate cast, so the chimney breast never blocks the firebox lights
    // from reaching the walls beside it.
    m.receiveShadow = true;
    root.add(m);
    if (name) boxCorners.push({ name, mesh: m });
    return m;
  }

  // Layout rectangles in world units, derived from the stage fractions.
  const open = stageRect(camera, FIREBOX, BREAST_FRONT_Z);   // the opening
  const win = stageRect(camera, WINDOW, 0);                  // window hole
  const breastX0 = open.x0 - MANTEL_OVERHANG;
  const breastX1 = open.x1 + MANTEL_OVERHANG;

  // Chimney breast (stone): pillars, lintel (flue headroom) and base in front
  // of the log wall; each box scales its own UVs, so the stone size is uniform.
  const breastBox = (x0, x1, y0, y1) => {
    const m = stoneFor();
    breastMatUsed = breastMatUsed || m;
    return box(x0, x1, y0, y1, 0, BREAST_FRONT_Z, m, 'breast', STONE_TILE);
  };
  breastBox(breastX0, open.x0, 0, BREAST_TOP_Y);
  breastBox(open.x1, breastX1, 0, BREAST_TOP_Y);
  breastBox(open.x0, open.x1, open.y1, BREAST_TOP_Y);
  breastBox(open.x0, open.x1, 0, open.y0);

  // Firebox interior, seen through the opening: sides, top, ash floor and
  // the soot-blackened back wall.
  const fbMidY = (open.y0 + open.y1) / 2;
  const fbMidZ = (FIREBOX_BACK_Z + BREAST_FRONT_Z) / 2;
  const fbDepth = BREAST_FRONT_Z - FIREBOX_BACK_Z;
  const fbH = open.y1 - open.y0;
  const fbW = open.x1 - open.x0;

  sootMatUsed = sootFor();
  const backGeo = new THREE.PlaneGeometry(fbW, fbH);
  scaleUVs(backGeo, [[fbW, fbH]], SOOT_TILE);
  const back = new THREE.Mesh(backGeo, sootMatUsed);
  back.position.set((open.x0 + open.x1) / 2, fbMidY, FIREBOX_BACK_Z);
  back.name = 'firebox-back';
  back.receiveShadow = true;
  root.add(back);

  function innerPlane(w, h, material, name) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.name = name;
    m.receiveShadow = true; // the firebox interior catches the log shadows
    root.add(m);
    return m;
  }
  const sideL = innerPlane(fbDepth, fbH, boxInnerMat, 'firebox-side');
  sideL.rotation.y = Math.PI / 2;
  // Nudged 1 cm into the recess: exactly coplanar with the breast boxes'
  // inner faces would z-fight (striped moire at grazing angles).
  sideL.position.set(open.x0 + 0.01, fbMidY, fbMidZ);
  const sideR = innerPlane(fbDepth, fbH, boxInnerMat, 'firebox-side');
  sideR.rotation.y = -Math.PI / 2;
  sideR.position.set(open.x1 - 0.01, fbMidY, fbMidZ);
  const top = innerPlane(fbW, fbDepth, boxInnerMat, 'firebox-top');
  top.rotation.x = Math.PI / 2; // faces down into the firebox
  top.position.set((open.x0 + open.x1) / 2, open.y1 - 0.01, fbMidZ);
  const fbFloor = innerPlane(fbW, fbDepth, boxInnerMat, 'firebox-floor');
  fbFloor.rotation.x = -Math.PI / 2;
  fbFloor.position.set((open.x0 + open.x1) / 2, open.y0 + 0.01, fbMidZ);

  // Stone hearth in front of the firebox.
  hearthMatUsed = hearthFor();
  box(breastX0 - 0.05, breastX1 + 0.05, 0, HEARTH_TOP_Y,
      BREAST_FRONT_Z, BREAST_FRONT_Z + 0.55, hearthMatUsed, 'hearth', HEARTH_TILE);

  // Heavy timber mantel beam over the opening.
  mantelMatUsed = timberFor();
  box(open.x0 - MANTEL_OVERHANG, open.x1 + MANTEL_OVERHANG,
      open.y1, open.y1 + MANTEL_H, -0.05, BREAST_FRONT_Z + 0.22,
      mantelMatUsed, 'mantel', TIMBER_TILE);

  // Iron grate inside the firebox, resting on its floor: two side rails, two
  // end rails and three cross bars (the logs land on these in t006).
  const grateX0 = open.x0 + 0.27;
  const grateX1 = open.x1 - 0.27;
  const grateZ0 = fbMidZ - 0.18;
  const grateZ1 = fbMidZ + 0.18;
  const gy = open.y0;
  grateMatUsed = ironFor();
  box(grateX0, grateX1, gy, gy + 0.06, grateZ0, grateZ0 + 0.06, grateMatUsed, 'grate', IRON_TILE);
  box(grateX0, grateX1, gy, gy + 0.06, grateZ1 - 0.06, grateZ1, grateMatUsed, 'grate', IRON_TILE);
  box(grateX0, grateX0 + 0.06, gy, gy + 0.06, grateZ0, grateZ1, grateMatUsed, 'grate', IRON_TILE);
  box(grateX1 - 0.06, grateX1, gy, gy + 0.06, grateZ0, grateZ1, grateMatUsed, 'grate', IRON_TILE);
  for (let i = 1; i <= 3; i++) {
    const gx = grateX0 + (grateX1 - grateX0) * i / 4;
    box(gx - 0.025, gx + 0.025, gy, gy + 0.05, grateZ0 + 0.06, grateZ1 - 0.06,
        grateMatUsed, 'grate', IRON_TILE);
  }
  // The grate casts the fire light's shadows alongside the logs (t008).
  for (const c of boxCorners) {
    if (c.name === 'grate') c.mesh.castShadow = true;
  }

  // Log wall: rows of horizontal cylinders behind everything, split around
  // the window opening; a dark backing plane shows between the logs.
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(16, 5.6), chinkMat);
  backing.position.set(0, 2.0, -0.34);
  backing.name = 'wall-backing';
  backing.receiveShadow = true;
  root.add(backing);

  // One log tile covers LOG_TILE_M metres along the length; u always wraps
  // the circumference once so the contact grooves (texture u = 0.25 / 0.75)
  // stay aligned with where the neighbouring rows intersect.
  const LOG_TILE_M = 1.2;

  function logRow(yCenter, x0, x1, rowPhase) {
    const len = x1 - x0;
    const g = new THREE.CylinderGeometry(LOG_R, LOG_R, len, 12);
    g.rotateZ(Math.PI / 2); // cylinder axis along x
    const m = logMat.clone();
    m.map = logMat.map.clone();
    m.normalMap = logMat.normalMap.clone();
    for (const t of [m.map, m.normalMap]) {
      t.repeat.set(1, len / LOG_TILE_M);
      t.offset.y = rowPhase; // de-phase the tiling between rows
    }
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set((x0 + x1) / 2, yCenter, 0);
    mesh.name = 'wall';
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  let rowIndex = 0;
  for (let yc = LOG_R - 0.03; yc < 4.3; yc += LOG_PITCH) {
    // Split the row around every opening its band crosses (window, firebox):
    // the log wall must not stand in front of either recess.
    const cuts = [];
    for (const hole of [win, open]) {
      if (yc + LOG_R > hole.y0 && yc - LOG_R < hole.y1) cuts.push([hole.x0, hole.x1]);
    }
    cuts.sort((a, b) => a[0] - b[0]);
    let x = -LOG_HALF_LEN;
    for (const [hx0, hx1] of cuts) {
      if (hx0 > x) logRow(yc, x, hx0, rowIndex * 0.37);
      x = Math.max(x, hx1);
    }
    if (x < LOG_HALF_LEN) logRow(yc, x, LOG_HALF_LEN, rowIndex * 0.37);
    rowIndex++;
  }

  // Floor, from the wall towards the camera.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 9.4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 4.3);
  floor.name = 'floor';
  floor.receiveShadow = true;
  root.add(floor);

  // Window (t009, DESIGN.md §7): the real timber frame with mullions (2x3
  // panes) and sill in the opening, and the glass showing the outdoors scene
  // rendered to its own offscreen target (src/world/window.js). Its boards
  // join the shell's named-part list so shellInfo() still reports the
  // 'window-frame'.
  const winHandle = buildWindow({
    root, win, renderer, frameMaterial: timberFor(), seed,
  });
  for (const m of winHandle.frameMeshes) {
    boxCorners.push({ name: 'window-frame', mesh: m });
  }

  // ------------------------------------------------------------- lighting
  // The placeholder rig (warm front-of-hearth point, hemisphere, moon
  // directional) is replaced by the fire light of t008: src/fire/light.js
  // adds the two firebox point lights (the deep one casts shadows), the
  // cool ambient and the moonlight fill, all driven by the sim.

  // ------------------------------------------------------------- shellInfo
  // Project built geometry back to stage fractions (cy from the top).
  root.updateMatrixWorld(true);
  const partRects = makePartRects(camera, boxCorners, open, win, {
    fireboxFrontZ: BREAST_FRONT_Z, fireboxBackZ: FIREBOX_BACK_Z,
  });

  const parts = ['wall', 'floor', 'breast', 'firebox-back', 'hearth',
    'mantel', 'grate', 'window-frame'];

  // ------------------------------------------------------------- materialInfo
  // Which procedural textures each part carries (t003 checks read this).
  const matInfo = (m) => ({ map: !!m.map, normalMap: !!m.normalMap });

  return {
    parts,
    // World-space firebox opening (on the breast-front plane) plus the recess
    // depth, so the fire sim domain and the flame planes can be placed in
    // world units (tasks t004/t005).
    fireboxWorld: {
      x0: open.x0, x1: open.x1, y0: open.y0, y1: open.y1,
      frontZ: BREAST_FRONT_Z, backZ: FIREBOX_BACK_Z,
    },
    // World-space window hole (on the wall plane) and the window handle
    // (frame/glass/outdoors; task t009). windowBounds is the frame+sill
    // extent for the cam=window check preset.
    windowWorld: win,
    // World-space mantel beam rect (t024): the shelf the framed photograph
    // stands on (topY), how far it protrudes (z1), and the breast face
    // (breastZ) it leans back against.
    mantelWorld: {
      x0: open.x0 - MANTEL_OVERHANG, x1: open.x1 + MANTEL_OVERHANG,
      topY: open.y1 + MANTEL_H,
      z0: -0.05, z1: BREAST_FRONT_Z + 0.22,
      breastZ: BREAST_FRONT_Z,
    },
    window: winHandle,
    // World-space grate rect (rails rest on the firebox floor at gy), so the
    // log slots (t006) can rest logs on the real grate.
    grateWorld: {
      x0: grateX0, x1: grateX1, z0: grateZ0, z1: grateZ1,
      midZ: fbMidZ, topY: gy + 0.06,
    },
    info() {
      const out = { parts: [...parts] };
      for (const k of Object.keys(partRects)) out[k] = { ...partRects[k] };
      return out;
    },
    materialInfo() {
      return {
        wall: matInfo(logMat),
        breast: matInfo(breastMatUsed),
        hearth: matInfo(hearthMatUsed),
        mantel: matInfo(mantelMatUsed),
        grate: matInfo(grateMatUsed),
        'firebox-back': matInfo(sootMatUsed),
        sootBack: !!(sootMatUsed && sootMatUsed.map),
      };
    },
  };
}