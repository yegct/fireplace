import * as THREE from 'three';
import flameVert from './shaders/flame.vert';
import flameFrag from './shaders/flame.frag';

// ---------------------------------------------------------------------------
// The simple t004 fire visual: one emissive plane inside the firebox that
// samples the sim's temperature field and maps it through a warm ramp
// (additive, so it reads as a glow). It is a placeholder for the real flame
// rendering that t005 builds; t005 removes it.
//
// The sim domain is mapped to world units: its width spans the firebox opening
// and its height matches the 256x192 grid aspect, so the plane (which covers
// just the opening) samples the lower part of the domain. The headroom above
// the opening is hidden behind the lintel.
// ---------------------------------------------------------------------------

export function createFireGlow(firebox) {
  const { x0, x1, y0, y1, frontZ, backZ } = firebox;
  const w = x1 - x0;
  const h = y1 - y0;

  // Domain height matched to the grid aspect (256 wide x 192 tall).
  const domainH = w * (192 / 256);
  const yScale = h / domainH; // the opening shows the bottom yScale of the domain

  // Sit the plane just inside the firebox, in front of the iron grate so the
  // glow is not occluded, but behind the breast's front face.
  const fbMidZ = (backZ + frontZ) / 2;
  const grateFrontZ = fbMidZ + 0.18;
  const z = Math.min(frontZ - 0.05, grateFrontZ + 0.07);

  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: flameVert,
    fragmentShader: flameFrag,
    uniforms: {
      uSim: { value: null },
      uYScale: { value: yScale },
      uIntensity: { value: 1.5 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  mesh.name = 'fire-glow';
  mesh.frustumCulled = false;

  return {
    mesh,
    yScale,
    // The sim ping-pongs its targets, so the plane's texture is re-pointed at
    // the current scalar field every frame.
    setSimTexture(t) { mat.uniforms.uSim.value = t; },
    setIntensity(v) { mat.uniforms.uIntensity.value = v; },
  };
}