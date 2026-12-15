import * as THREE from 'three';
import photoUrl from '../assets/ac_ct.jpg';
import { paintWoodCanvas } from './signtexture.js';

// ---------------------------------------------------------------------------
// The owner's framed photograph on the mantel (task t024).
//
// A small framed print standing on the mantel top just right of the hanging
// "Merry Christmas" sign (window side), leaning a few degrees back against
// the chimney breast: dark stained-wood rails around a recessed print plane
// carrying the owner's photograph (the one owner-approved bundled image,
// inlined as a data URL by the harness), closed at the back by a board.
//
// The print receives the fire's warm light and casts its soft shadow on the
// breast like the sign does; the whole object is static -- no PRNG, no sway,
// identical for every seed. The wood grain is the sign's weathered plank
// canvas tinted to a dark walnut, so the frame reads as cabin timber.
// ---------------------------------------------------------------------------

const LEAN_DEG = 12;        // lean back against the breast (check: 2..25)
const PHOTO_W = 0.312;      // print size in metres; the image is 960x1024
const PHOTO_H = 0.3328;
const BORDER = 0.018;       // rail width around the print
const DEPTH = 0.024;        // frame depth
const ROUGHNESS = 0.5;      // mid roughness: a faint sheen under the fire

export function createPhoto(scene, { mantel, x, maxAnisotropy = 1 }) {
  const ow = PHOTO_W + 2 * BORDER;   // outer frame size
  const oh = PHOTO_H + 2 * BORDER;

  const group = new THREE.Group();
  group.name = 'photo';
  scene.add(group);

  // ------------------------------------------------------------- materials
  const woodTex = new THREE.CanvasTexture(paintWoodCanvas(128, 128));
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.anisotropy = maxAnisotropy;
  const frameMat = new THREE.MeshStandardMaterial({
    map: woodTex, color: 0x8a6544, roughness: 0.8, metalness: 0.0,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x241a10, roughness: 0.9, metalness: 0.0,
  });

  // The print: plain mid-roughness standard material until the JPEG decodes
  // (a data URL, so a few milliseconds), then the photograph goes on the map.
  const photoMat = new THREE.MeshStandardMaterial({
    roughness: ROUGHNESS, metalness: 0.0,
  });
  let image = [0, 0];
  new THREE.TextureLoader().load(photoUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    photoMat.map = tex;
    photoMat.needsUpdate = true;
    image = [tex.image.width, tex.image.height];
  });

  // ------------------------------------------------------------- geometry
  // Local frame: origin at the frame centre, +z out of the print, the back
  // of the rails at z = -DEPTH. The print sits recessed inside the rails so
  // the frame reads as a moulding around it.
  const meshes = [];
  const add = (geo, mat, px, py, pz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    m.receiveShadow = true;
    m.name = 'photo';
    group.add(m);
    meshes.push(m);
    return m;
  };

  const railH = new THREE.BoxGeometry(ow, BORDER, DEPTH);
  const railV = new THREE.BoxGeometry(BORDER, PHOTO_H, DEPTH);
  add(railH, frameMat, 0, (PHOTO_H + BORDER) / 2, -DEPTH / 2);   // top
  add(railH, frameMat, 0, -(PHOTO_H + BORDER) / 2, -DEPTH / 2);  // bottom
  add(railV, frameMat, -(PHOTO_W + BORDER) / 2, 0, -DEPTH / 2);  // left
  add(railV, frameMat, (PHOTO_W + BORDER) / 2, 0, -DEPTH / 2);   // right
  // Back board, inset 2 mm inside the rails so no face is coplanar with one.
  add(new THREE.BoxGeometry(ow - 0.004, oh - 0.004, 0.005), backMat,
      0, 0, -DEPTH + 0.003);
  const print = add(new THREE.PlaneGeometry(PHOTO_W, PHOTO_H), photoMat,
                    0, 0, -0.007);

  // ------------------------------------------------------------- placement
  // Stand on the mantel top with the top-back corner leaning on the breast
  // face: rotate about x by -LEAN_DEG, then put the group where the bottom-
  // back corner rests on the shelf and the top-back corner just touches the
  // stone (1 mm clear, so nothing z-fights with the breast).
  const L = THREE.MathUtils.degToRad(LEAN_DEG);
  const spin = new THREE.Vector3(1, 0, 0);
  const bottomBack = new THREE.Vector3(0, -oh / 2, -DEPTH).applyAxisAngle(spin, -L);
  const topBack = new THREE.Vector3(0, oh / 2, -DEPTH).applyAxisAngle(spin, -L);
  group.position.set(x, mantel.topY - bottomBack.y, mantel.breastZ + 0.001 - topBack.z);
  group.rotation.x = -L;

  function info() {
    return {
      exists: true,
      // Centre of the framed print in world space (static).
      position: [group.position.x, group.position.y, group.position.z],
      width: ow,
      height: oh,
      leanDeg: LEAN_DEG,
      castShadow: meshes.every((m) => m.castShadow),
      receiveShadow: meshes.every((m) => m.receiveShadow),
      materialType: photoMat.type,
      texture: [...image],
      image: [...image],
    };
  }

  return {
    group,
    print,
    info,
    // Static world centre (for the ?cam=photo check preset).
    centerWorld: group.position.clone(),
  };
}