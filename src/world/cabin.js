import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Cabin shell blockout (task t002).
//
// The DESIGN.md §3 composition as real geometry with flat dark materials:
// horizontal log wall, floor, a stone chimney breast slightly left of centre
// with a deep firebox and soot-blackened back wall, a stone hearth in front,
// a heavy timber mantel over the opening, an iron grate inside the firebox,
// and the window opening upper right (dark cool placeholder fill until t009).
// Procedural textures (t003) and the fire light (t008) replace these flat
// materials later; for now one dim static light keeps the shapes readable.
//
// The layout is authored in stage fractions -- fx across the 16:9 frame from
// the left, fy from the top -- and converted to world units through the fixed
// camera (stageRect), so the composition holds by construction. info()
// projects the built geometry back to stage fractions for
// window.__demo.shellInfo().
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

export function buildCabin(scene, camera) {
  camera.updateMatrixWorld(true);

  const root = new THREE.Group();
  root.name = 'cabin';
  scene.add(root);

  // ------------------------------------------------------------- materials
  // Flat dark palette (DESIGN.md §6): warm browns and ambers inside, cool
  // dark blue for the window placeholder. Textures arrive in t003.
  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 1.0, metalness: 0.0, ...extra });

  const logMat = mat(0x4b3620);        // horizontal round logs
  const chinkMat = mat(0x191108);      // dark backing between the logs
  const stoneMat = mat(0x4a443a);      // chimney breast
  const hearthMat = mat(0x262420);     // hearth stones
  const timberMat = mat(0x382716);     // mantel beam
  const ironMat = mat(0x2b2b30, { metalness: 0.6, roughness: 0.5 });
  const boxInnerMat = mat(0x0a0705);   // firebox sides/top/floor
  const sootMat = mat(0x050403);       // soot-blackened back wall
  const frameMat = mat(0x302213);      // window frame
  const floorMat = mat(0x2b1e10);
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x16233a, roughness: 1.0,
    emissive: 0x0e1a2e, emissiveIntensity: 1.0, // cool night placeholder
  });

  // ------------------------------------------------------------- geometry
  const boxCorners = []; // collected per named part for shellInfo()

  function box(x0, x1, y0, y1, z0, z1, material, name) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.name = name || '';
    root.add(m);
    if (name) boxCorners.push({ name, mesh: m });
    return m;
  }

  function cornersOf(mesh) {
    const g = mesh.geometry;
    g.computeBoundingBox();
    const pts = [];
    const bb = g.boundingBox;
    for (const x of [bb.min.x, bb.max.x])
      for (const y of [bb.min.y, bb.max.y])
        for (const z of [bb.min.z, bb.max.z])
          pts.push(new THREE.Vector3(x, y, z).applyMatrix4(mesh.matrixWorld));
    return pts;
  }

  // Layout rectangles in world units, derived from the stage fractions.
  const open = stageRect(camera, FIREBOX, BREAST_FRONT_Z);   // the opening
  const win = stageRect(camera, WINDOW, 0);                  // window hole
  const breastX0 = open.x0 - MANTEL_OVERHANG;
  const breastX1 = open.x1 + MANTEL_OVERHANG;

  // Chimney breast (stone): two pillars, the lintel above the opening (the
  // flue headroom) and the base below it, in front of the log wall.
  box(breastX0, open.x0, 0, BREAST_TOP_Y, 0, BREAST_FRONT_Z, stoneMat, 'breast');
  box(open.x1, breastX1, 0, BREAST_TOP_Y, 0, BREAST_FRONT_Z, stoneMat, 'breast');
  box(open.x0, open.x1, open.y1, BREAST_TOP_Y, 0, BREAST_FRONT_Z, stoneMat, 'breast');
  box(open.x0, open.x1, 0, open.y0, 0, BREAST_FRONT_Z, stoneMat, 'breast');

  // Firebox interior, seen through the opening: sides, top, ash floor and
  // the soot-blackened back wall.
  const fbMidY = (open.y0 + open.y1) / 2;
  const fbMidZ = (FIREBOX_BACK_Z + BREAST_FRONT_Z) / 2;
  const fbDepth = BREAST_FRONT_Z - FIREBOX_BACK_Z;
  const fbH = open.y1 - open.y0;
  const fbW = open.x1 - open.x0;

  const back = new THREE.Mesh(new THREE.PlaneGeometry(fbW, fbH), sootMat);
  back.position.set((open.x0 + open.x1) / 2, fbMidY, FIREBOX_BACK_Z);
  back.name = 'firebox-back';
  root.add(back);

  function innerPlane(w, h, material, name) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.name = name;
    root.add(m);
    return m;
  }
  const sideL = innerPlane(fbDepth, fbH, boxInnerMat, 'firebox-side');
  sideL.rotation.y = Math.PI / 2;
  sideL.position.set(open.x0, fbMidY, fbMidZ);
  const sideR = innerPlane(fbDepth, fbH, boxInnerMat, 'firebox-side');
  sideR.rotation.y = -Math.PI / 2;
  sideR.position.set(open.x1, fbMidY, fbMidZ);
  const top = innerPlane(fbW, fbDepth, boxInnerMat, 'firebox-top');
  top.rotation.x = Math.PI / 2; // faces down into the firebox
  top.position.set((open.x0 + open.x1) / 2, open.y1, fbMidZ);
  const fbFloor = innerPlane(fbW, fbDepth, boxInnerMat, 'firebox-floor');
  fbFloor.rotation.x = -Math.PI / 2;
  fbFloor.position.set((open.x0 + open.x1) / 2, open.y0, fbMidZ);

  // Stone hearth in front of the firebox.
  box(breastX0 - 0.05, breastX1 + 0.05, 0, HEARTH_TOP_Y,
      BREAST_FRONT_Z, BREAST_FRONT_Z + 0.55, hearthMat, 'hearth');

  // Heavy timber mantel beam over the opening.
  box(open.x0 - MANTEL_OVERHANG, open.x1 + MANTEL_OVERHANG,
      open.y1, open.y1 + MANTEL_H, -0.05, BREAST_FRONT_Z + 0.22,
      timberMat, 'mantel');

  // Iron grate inside the firebox, resting on its floor: two side rails, two
  // end rails and three cross bars (the logs land on these in t006).
  const grateX0 = open.x0 + 0.27;
  const grateX1 = open.x1 - 0.27;
  const grateZ0 = fbMidZ - 0.18;
  const grateZ1 = fbMidZ + 0.18;
  const gy = open.y0;
  box(grateX0, grateX1, gy, gy + 0.06, grateZ0, grateZ0 + 0.06, ironMat, 'grate');
  box(grateX0, grateX1, gy, gy + 0.06, grateZ1 - 0.06, grateZ1, ironMat, 'grate');
  box(grateX0, grateX0 + 0.06, gy, gy + 0.06, grateZ0, grateZ1, ironMat, 'grate');
  box(grateX1 - 0.06, grateX1, gy, gy + 0.06, grateZ0, grateZ1, ironMat, 'grate');
  for (let i = 1; i <= 3; i++) {
    const gx = grateX0 + (grateX1 - grateX0) * i / 4;
    box(gx - 0.025, gx + 0.025, gy, gy + 0.05, grateZ0 + 0.06, grateZ1 - 0.06,
        ironMat, 'grate');
  }

  // Log wall: rows of horizontal cylinders behind everything, split around
  // the window opening; a dark backing plane shows between the logs.
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(16, 5.6), chinkMat);
  backing.position.set(0, 2.0, -0.34);
  backing.name = 'wall-backing';
  root.add(backing);

  function logRow(yCenter, x0, x1) {
    const g = new THREE.CylinderGeometry(LOG_R, LOG_R, x1 - x0, 12);
    g.rotateZ(Math.PI / 2); // cylinder axis along x
    const m = new THREE.Mesh(g, logMat);
    m.position.set((x0 + x1) / 2, yCenter, 0);
    m.name = 'wall';
    root.add(m);
  }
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
      if (hx0 > x) logRow(yc, x, hx0);
      x = Math.max(x, hx1);
    }
    if (x < LOG_HALF_LEN) logRow(yc, x, LOG_HALF_LEN);
  }

  // Floor, from the wall towards the camera.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 9.4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 4.3);
  floor.name = 'floor';
  root.add(floor);

  // Window: timber frame around the hole (overlapping its edges), sill board
  // below, and the cool placeholder fill recessed behind the wall plane.
  const fw = 0.10; // frame board width
  box(win.x0 - fw, win.x0 + 0.07, win.y0 - 0.13, win.y1 + 0.13, 0, 0.18,
      frameMat, 'window-frame');
  box(win.x1 - 0.07, win.x1 + fw, win.y0 - 0.13, win.y1 + 0.13, 0, 0.18,
      frameMat, 'window-frame');
  box(win.x0 - fw, win.x1 + fw, win.y1 - 0.02, win.y1 + 0.13, 0, 0.18,
      frameMat, 'window-frame');
  box(win.x0 - fw, win.x1 + fw, win.y0 - 0.13, win.y0 + 0.02, 0, 0.18,
      frameMat, 'window-frame'); // sill
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(win.x1 - win.x0 + 0.2, win.y1 - win.y0 + 0.2),
    windowMat);
  glass.position.set((win.x0 + win.x1) / 2, (win.y0 + win.y1) / 2, -0.06);
  glass.name = 'window-fill';
  root.add(glass);

  // ------------------------------------------------------------- lighting
  // One dim static light so the blockout reads (the fire light replaces this
  // role in t008): a warm point in front of the hearth, cool hemisphere fill
  // and a faint cool directional from the window side.
  const hemi = new THREE.HemisphereLight(0x3a4860, 0x201509, 3.5);
  const firePlaceholder = new THREE.PointLight(0xff9a55, 9, 14, 2);
  firePlaceholder.position.set(-0.55, 1.5, 2.4);
  const moonFill = new THREE.DirectionalLight(0x91b1d6, 0.7);
  moonFill.position.set(5, 3.5, 3);
  root.add(hemi, firePlaceholder, moonFill);

  // ------------------------------------------------------------- shellInfo
  // Project built geometry back to stage fractions (cy from the top).
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  function projectPoints(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      v.copy(p).project(camera);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    const fx0 = (minX + 1) / 2, fx1 = (maxX + 1) / 2;
    const fy0 = (1 - maxY) / 2, fy1 = (1 - minY) / 2;
    return { cx: (fx0 + fx1) / 2, cy: (fy0 + fy1) / 2,
             w: fx1 - fx0, h: fy1 - fy0 };
  }

  function rectPoints(r, z) {
    const pts = [];
    for (const x of [r.x0, r.x1])
      for (const y of [r.y0, r.y1]) pts.push(new THREE.Vector3(x, y, z));
    return pts;
  }

  const partRects = {};
  const seen = new Set();
  for (const { name, mesh } of boxCorners) {
    if (seen.has(name)) continue; // one entry per named part (first mesh)
    seen.add(name);
    partRects[name] = projectPoints(cornersOf(mesh));
  }
  // Parts that are planes or groups of boxes: union their corners.
  function unionRects(names) {
    const pts = [];
    for (const { name, mesh } of boxCorners)
      if (names.includes(name)) pts.push(...cornersOf(mesh));
    return projectPoints(pts);
  }
  partRects.firebox = projectPoints(rectPoints(open, BREAST_FRONT_Z));
  partRects.window = projectPoints(rectPoints(win, 0));
  partRects.wall = projectPoints([
    new THREE.Vector3(-8, -0.3, 0), new THREE.Vector3(8, -0.3, 0),
    new THREE.Vector3(-8, 4.4, 0), new THREE.Vector3(8, 4.4, 0),
  ]);
  partRects.floor = projectPoints([
    new THREE.Vector3(-8, 0, -0.4), new THREE.Vector3(8, 0, -0.4),
    new THREE.Vector3(-8, 0, 9), new THREE.Vector3(8, 0, 9),
  ]);
  partRects['firebox-back'] = projectPoints(rectPoints(open, FIREBOX_BACK_Z));
  partRects.breast = unionRects(['breast']);
  partRects.grate = unionRects(['grate']);
  partRects['window-frame'] = unionRects(['window-frame']);

  const parts = ['wall', 'floor', 'breast', 'firebox-back', 'hearth',
    'mantel', 'grate', 'window-frame'];

  return {
    parts,
    info() {
      const out = { parts: [...parts] };
      for (const k of Object.keys(partRects)) out[k] = { ...partRects[k] };
      return out;
    },
  };
}