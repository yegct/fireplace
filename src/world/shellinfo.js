import * as THREE from 'three';

// Projects the built cabin geometry back to stage fractions (fx across the
// 16:9 frame from the left, fy from the top) for window.__demo.shellInfo()
// (task t002). Pure helpers: they read world-space corners and the camera.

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

// World corners of the rectangle r = {x0, x1, y0, y1} on the plane z = planeZ.
function rectPoints(r, planeZ) {
  const pts = [];
  for (const x of [r.x0, r.x1])
    for (const y of [r.y0, r.y1]) pts.push(new THREE.Vector3(x, y, planeZ));
  return pts;
}

// `planes` carries the world z of the firebox opening front and of the soot
// back; the rest are fixed stage extents.
export function makePartRects(camera, boxCorners, open, win, planes) {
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

  const partRects = {};
  const seen = new Set();
  for (const { name, mesh } of boxCorners) {
    if (seen.has(name)) continue; // one entry per named part (first mesh)
    seen.add(name);
    partRects[name] = projectPoints(cornersOf(mesh));
  }
  // Parts that are planes or groups of boxes: union their corners.
  const unionRects = (names) => {
    const pts = [];
    for (const { name, mesh } of boxCorners)
      if (names.includes(name)) pts.push(...cornersOf(mesh));
    return projectPoints(pts);
  };

  partRects.firebox = projectPoints(rectPoints(open, planes.fireboxFrontZ));
  partRects.window = projectPoints(rectPoints(win, 0));
  partRects.wall = projectPoints([
    new THREE.Vector3(-8, -0.3, 0), new THREE.Vector3(8, -0.3, 0),
    new THREE.Vector3(-8, 4.4, 0), new THREE.Vector3(8, 4.4, 0),
  ]);
  partRects.floor = projectPoints([
    new THREE.Vector3(-8, 0, -0.4), new THREE.Vector3(8, 0, -0.4),
    new THREE.Vector3(-8, 0, 9), new THREE.Vector3(8, 0, 9),
  ]);
  partRects['firebox-back'] = projectPoints(rectPoints(open, planes.fireboxBackZ));
  partRects.breast = unionRects(['breast']);
  partRects.grate = unionRects(['grate']);
  partRects['window-frame'] = unionRects(['window-frame']);
  return partRects;
}