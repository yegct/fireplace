// Shape helpers for the snow coverage map (task t011), shared by the init and
// update passes. Pure functions over the glass uv (0..1 across the pane field;
// the transoms sit at paneV.x / paneV.y), no uniforms of their own.

// Distance to the glass rectangle boundary (frame edge), aspect-weighted.
float edgeDist(vec2 uv) {
  float ex = min(uv.x, 1.0 - uv.x);
  float ey = min(uv.y, 1.0 - uv.y);
  return min(ex * 1.35, ey);
}

// Distance to the nearest lower pane corner: the lower corners of the 2x3 pane
// grid sit on {0, 0.5, 1} x {0, transom1, transom2} in glass uv.
float cornerDist(vec2 uv, vec2 paneV) {
  float cd = 1e3;
  for (int i = 0; i < 3; i++) {
    float u = float(i) * 0.5;
    for (int j = 0; j < 3; j++) {
      float v = (j == 0) ? 0.0 : ((j == 1) ? paneV.x : paneV.y);
      vec2 d = (uv - vec2(u, v)) * vec2(1.35, 1.0);
      cd = min(cd, length(d));
    }
  }
  return cd;
}

// Melt weight: 1 at each pane's centre, ~0.1 at the pane edges — the glass is
// warmest in the pane centres, so melting recedes from there outward and the
// edges (frame, mullions) stay last (DESIGN.md §7).
float meltWeight(vec2 uv, vec2 paneV) {
  float uc = (uv.x < 0.5) ? 0.25 : 0.75;
  float v0, v1;
  if (uv.y < paneV.x) { v0 = 0.0; v1 = paneV.x; }
  else if (uv.y < paneV.y) { v0 = paneV.x; v1 = paneV.y; }
  else { v0 = paneV.y; v1 = 1.0; }
  float vc = 0.5 * (v0 + v1);
  float du = abs(uv.x - uc) * 4.0;                // 0 centre, 1 pane side
  float dv = abs(uv.y - vc) / (0.5 * (v1 - v0));  // 0 centre, 1 pane top/bottom
  return 1.0 - 0.9 * smoothstep(0.15, 1.0, max(du, dv));
}