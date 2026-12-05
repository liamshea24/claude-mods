// The shape of Brain's logo: a brain made of nodes and connections. Pure maths, no page needed, so the sidebar animation
// and the logo file are drawn from the same points. x is left to right, y is up, z is front to back.
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function buildBrain({ nodes = 230, links = 3, seed = 7 } = {}) {
  const rand = rng(seed), pts = [], hemi = [];
  for (const h of [-1, 1]) {
    for (let i = 0; i < nodes; i++) {
      // an even scatter over a squashed sphere (Fibonacci spiral), then folded like a cortex
      const k = (i + .5) / nodes, phi = Math.acos(1 - 2 * k), th = i * Math.PI * (1 + Math.sqrt(5));
      let nx = Math.sin(phi) * Math.cos(th), ny = Math.cos(phi), nz = Math.sin(phi) * Math.sin(th);
      const fold = .075 * Math.sin(9 * nx + 4 * ny) * Math.sin(8 * nz - 3 * nx) + .05 * Math.sin(13 * ny + 6 * nz) + .03 * (rand() - .5);
      const r = 1 + fold;
      // each half is a long, slightly flattened egg; the temporal lobe bulges low at the back
      let x = h * .52 + nx * .5 * r, y = ny * .66 * r - (nz > .1 && ny < .1 ? .1 * nz : 0), z = nz * 1.08 * r;
      if (h * x < .035) x = h * .035; // the gap between the halves
      pts.push({ x, y, z, h, ph: rand() * 6.283 });
      hemi.push(h);
    }
  }
  // the cerebellum (a small folded ball low at the back) and the brainstem under it, so the side view reads as a brain
  const small = Math.max(14, Math.round(nodes * .22));
  for (let i = 0; i < small; i++) {
    const k = (i + .5) / small, phi = Math.acos(1 - 2 * k), th = i * Math.PI * (1 + Math.sqrt(5)), r = 1 + .09 * Math.sin(11 * phi + 5 * th) + .03 * (rand() - .5);
    pts.push({ x: Math.sin(phi) * Math.cos(th) * .36 * r, y: -.5 + Math.cos(phi) * .2 * r, z: -.72 + Math.sin(phi) * Math.sin(th) * .34 * r, h: 2, ph: rand() * 6.283 });
  }
  const stem = 7;
  for (let i = 0; i < stem; i++) pts.push({ x: 0, y: -.44 - i * .075, z: -.22 - i * .035, h: 3, ph: rand() * 6.283 });
  // each node joins its nearest neighbours in its own half; a few long links cross the gap
  const edges = [], seen = new Set(), add = (a, b) => { const key = a < b ? a * 4096 + b : b * 4096 + a; if (a !== b && !seen.has(key)) { seen.add(key); edges.push([a, b]); } };
  for (let a = 0; a < pts.length; a++) {
    const d = [];
    for (let b = 0; b < pts.length; b++) if (b !== a && pts[b].h === pts[a].h) d.push([(pts[a].x - pts[b].x) ** 2 + (pts[a].y - pts[b].y) ** 2 + (pts[a].z - pts[b].z) ** 2, b]);
    d.sort((p, q) => p[0] - q[0]);
    for (let k = 0; k < links; k++) add(a, d[k][1]);
  }
  for (let a = 0; a < pts.length; a++) {
    if (pts[a].h !== -1 || Math.abs(pts[a].x) > .12 || rand() > .35) continue;
    let best = -1, bd = 1e9;
    for (let b = 0; b < pts.length; b++) if (pts[b].h === 1) { const dd = (pts[a].x - pts[b].x) ** 2 + (pts[a].y - pts[b].y) ** 2 + (pts[a].z - pts[b].z) ** 2; if (dd < bd) { bd = dd; best = b; } }
    if (best >= 0) add(a, best);
  }
  return { pts, edges };
}

// Turn the brain about the vertical axis by `spin`, tip it by `tilt`, and project it: [screenX, screenY, depth] per node.
export function projectBrain(pts, spin, tilt = -.28, view = .5) {
  const cs = Math.cos(spin + view), ss = Math.sin(spin + view), ct = Math.cos(tilt), st = Math.sin(tilt);
  return pts.map(p => { const X = p.x * cs + p.z * ss, Z = -p.x * ss + p.z * cs, Y = p.y * ct - Z * st, Z2 = p.y * st + Z * ct, f = 4.4 / (4.4 - Z2); return [X * f, -Y * f, Z2]; });
}
