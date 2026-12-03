// Galaxy view, "Mycelium": Brain's notes as a live graph (like Obsidian's graph view) drawn as a neural / fungal
// network on black, from a reference image. Home.md is the main file in the middle; each
// note group is a hub, a small round node with a short monospace name. Notes are white dots held near their hub by
// springs; everything drifts a little on its own and links tug on each other, so the web breathes like Obsidian's
// graph. Drag any dot or hub and its neighbours follow, then it springs back. Thin white fibers run from every note into its hub and along the real [[links]] hub to hub.
// WebGL2: fiber geometry is static (node indices + curve shape); the vertex shader reads live node positions from a
// small float texture and bends every fiber there, so each frame uploads only ~370 positions. Physics is plain JS
// (a few thousand spring/repulsion pairs a frame). Labels, hover and the selected note's links draw on a 2D overlay.

const TAU = Math.PI * 2;
export const rng = seed => () => { // mulberry32 (public domain)
  seed = (seed + 0x6d2b79f5) >>> 0; let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Rest layout. The Home group sits on the main file in the middle; the other hubs ring it, biggest nearest.
// Notes rest in a cloud round their hub.
export function layoutWeb(notes, seed = 7) {
  const rand = rng(seed);
  const counts = {}; for (const n of notes) counts[n.cluster] = (counts[n.cluster] || 0) + 1;
  const names = Object.keys(counts).sort((a, b) => (b === 'Home') - (a === 'Home') || counts[b] - counts[a]); // Home first
  const hubs = names.map((name, i) => {
    const home = name === 'Home', ring = i - (counts.Home ? 1 : 0), r = home ? 0 : 420 + 170 * Math.sqrt(ring), a = ring * 2.39996 + .6 + (rand() - .5) * .3;
    return { name, n: counts[name], home, r, x: Math.cos(a) * r * 1.3, y: Math.sin(a) * r * .75, ph: rand() * TAU,
      spread: 60 + Math.sqrt(counts[name]) * 20 };
  });
  const byName = new Map(hubs.map(h => [h.name, h]));
  const pos = notes.map(n => {
    const h = byName.get(n.cluster), d = h.spread * (.35 + Math.pow(rand(), .6) * .9), a = rand() * TAU;
    return { x: h.x + Math.cos(a) * d * 1.15, y: h.y + Math.sin(a) * d * .85, h, ph: rand() * TAU };
  });
  return { hubs, pos, byName };
}

// fibers: P0 = node i0 + j0 and P3 = node i3 + j3; P1/P2 are either other nodes (+offset) when i1 >= 0, or points
// along P0→P3 bent sideways (c = along1, side1, along2, side2) when i1 < 0
const VS_LINE = `#version 300 es
in vec4 idx; in vec4 c; in vec4 j; in vec3 m; // m: t, brightness, sway
uniform sampler2D uPos; uniform vec4 uCam, uOrb; uniform vec2 uRes; uniform float uTime, uNow, uGrow;
out float vA, vD;
// camera: uCam = (target x, target y, zoom px per unit at the target, screen offset px); uOrb = (target z, yaw, pitch, eye distance)
vec4 proj(vec3 p) {
  vec3 q = p - vec3(uCam.xy, uOrb.x);
  float cy = cos(uOrb.y), sy = sin(uOrb.y), cp = cos(uOrb.z), sp = sin(uOrb.z);
  q = vec3(q.x * cy - q.z * sy, q.y, q.x * sy + q.z * cy);
  q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  float depth = q.z + uOrb.w;
  if (depth < 60.) return vec4(9., 9., 9., 0.); // behind the eye: off screen
  float sc = uCam.z * uOrb.w / depth;
  return vec4((q.xy * sc + vec2(uCam.w, 0.)) / (uRes * .5), sc, clamp(1.45 - .5 * depth / uOrb.w, .22, 1.));
}
vec3 node(float i) { int k = int(i); vec4 t = texelFetch(uPos, ivec2(k % 256, k / 256), 0); return t.xyw; }
float grown(float i) { int k = int(i); return clamp((uNow - texelFetch(uPos, ivec2(k % 256, k / 256), 0).z) / uGrow, 0., 1.); }
void main() {
  vec3 P0 = node(idx.x) + vec3(j.xy, 0.), P3 = node(idx.w) + vec3(j.zw, 0.), P1, P2;
  if (idx.y < 0.) { // bend sideways and a little out of the plane, so strands fan in depth too
    vec3 d = P3 - P0, n = vec3(-d.y, d.x, length(d.xy) * .7);
    P1 = P0 + d * c.x + n * c.y; P2 = P0 + d * c.z + n * c.w;
  } else { P1 = node(idx.y) + vec3(c.xy, 0.); P2 = node(idx.z) + vec3(c.zw, 0.); }
  float t = m.x, u = 1. - t;
  vec3 p = u*u*u*P0 + 3.*u*u*t*P1 + 3.*u*t*t*P2 + t*t*t*P3;
  p += m.z * sin(3.14159 * t) * vec3(sin(uTime * .37 + p.y * .011), cos(uTime * .29 + p.x * .009), sin(uTime * .23 + p.x * .007)) * 7.;
  vec4 s = proj(p);
  gl_Position = vec4(s.xy, 0., 1.);
  vA = m.y * min(grown(idx.x), grown(idx.w)) * s.w; vD = s.w;
}`;
// points: a node (idx >= 0) or a fixed dust speck at xy
const VS_PT = `#version 300 es
in vec4 a; in float s; // a: idx, x, y, brightness; s: size in world units
uniform sampler2D uPos; uniform vec4 uCam, uOrb; uniform vec2 uRes; uniform float uDpr, uNow, uGrow, uTime, uGlow, uAlpha;
out float vA, vD;
// camera: uCam = (target x, target y, zoom px per unit at the target, screen offset px); uOrb = (target z, yaw, pitch, eye distance)
vec4 proj(vec3 p) {
  vec3 q = p - vec3(uCam.xy, uOrb.x);
  float cy = cos(uOrb.y), sy = sin(uOrb.y), cp = cos(uOrb.z), sp = sin(uOrb.z);
  q = vec3(q.x * cy - q.z * sy, q.y, q.x * sy + q.z * cy);
  q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  float depth = q.z + uOrb.w;
  if (depth < 60.) return vec4(9., 9., 9., 0.); // behind the eye: off screen
  float sc = uCam.z * uOrb.w / depth;
  return vec4((q.xy * sc + vec2(uCam.w, 0.)) / (uRes * .5), sc, clamp(1.45 - .5 * depth / uOrb.w, .22, 1.));
}
void main() {
  int k = int(a.x);
  vec4 q = texelFetch(uPos, ivec2(max(k, 0) % 256, max(k, 0) / 256), 0);
  vec3 p = a.x < 0. ? vec3(a.yz, sin(a.y * .013 + a.z * .007) * 700.) : q.xyw; // dust gets a fixed depth from its spot
  float g = a.x < 0. ? 1. : clamp((uNow - q.z) / uGrow, 0., 1.);
  vec4 r = proj(p);
  gl_Position = vec4(r.xy, 0., 1.);
  gl_PointSize = clamp(s * r.z * g * uGlow, 0., 260.) * uDpr;
  // a slow twinkle: each star on its own phase (dust a little stronger), glow pass is just bigger and fainter
  float tw = a.x < 0. ? .7 + .3 * sin(uTime * .9 + a.y * .05 + a.z * .03) : .85 + .15 * sin(uTime * 1.3 + a.x * 12.9898);
  vA = a.w * g * r.w * tw * uAlpha; vD = r.w;
}`;
const FS_LINE = `#version 300 es
precision mediump float; in float vA, vD; out vec4 o; uniform vec3 uC;
vec3 tint(float d) { return mix(vec3(1., .26, .14), vec3(1., .95, .84), d); } // far = tail-light red, near = headlight white (long-exposure road photo)
void main() { o = vec4(uC * tint(vD) * vA, 1.); }`;
const FS_PT = `#version 300 es
precision mediump float; in float vA, vD; out vec4 o; uniform vec3 uC;
vec3 tint(float d) { return mix(vec3(1., .26, .14), vec3(1., .95, .84), d); } // far = tail-light red, near = headlight white (long-exposure road photo)
void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
  float g = exp(-d * d * 9.) + .35 * exp(-d * d * 2.2); o = vec4(uC * tint(vD) * vA * g, 1.); }`;

export function galaxy(canvas, data, { onPick, onClear, onFocus, onFps, onReplay, reduced }) {
  const notes = data.notes, idx = new Map(notes.map((n, i) => [n.id, i]));
  const { hubs, pos, byName } = layoutWeb(notes);
  const NH = hubs.length, N = NH + notes.length, hubI = new Map(hubs.map((h, i) => [h, i]));
  const deg = notes.map(n => n.deg || 0), maxDeg = Math.max(1, ...deg);
  const links = data.links.map(([a, b]) => [idx.get(a), idx.get(b)]).filter(([a, b]) => a != null && b != null && a !== b);
  const adj = notes.map(() => []); for (const [a, b] of links) { adj[a].push(b); adj[b].push(a); }
  const mainI = notes.findIndex(n => n.id === 'v/Home.md'); // the main file, pinned on the Home hub

  // ---------- live nodes: hubs first, then notes ----------
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
  const zr = rng(53), HZ = hubs.map(h => h.home ? 0 : (zr() - .5) * 700), NZ = pos.map(p => (zr() - .5) * p.h.spread * 1.4); // rest depths
  hubs.forEach((h, i) => { X[i] = h.x; Y[i] = h.y; Z[i] = HZ[i]; });
  pos.forEach((p, j) => { X[NH + j] = p.x; Y[NH + j] = p.y; Z[NH + j] = HZ[hubs.indexOf(p.h)] + NZ[j]; });
  const hubOf = pos.map(p => hubI.get(p.h)), members = hubs.map((h, i) => pos.map((p, j) => j).filter(j => hubOf[j] === i));
  let T = 0, grab = -1; // drift clock; node being dragged
  // history replay: each note's start day (days since the oldest note); a hub starts with its oldest note
  const DAY = 864e5, t0 = Math.min(...notes.map(n => n.born || n.mtime || Date.now()));
  const BORN = new Float32Array(N);
  notes.forEach((n, j) => { BORN[NH + j] = ((n.born || n.mtime || t0) - t0) / DAY; });
  hubs.forEach((h, i) => { BORN[i] = Math.min(...members[i].map(j => BORN[NH + j])); });
  const spanD = Math.max(1, ...BORN);
  let replay = null; // { t: 0..1 } while playing
  const now = () => replay ? spanD * (1 - Math.pow(1 - replay.t, 2)) * 1.02 : 1e9;
  function step(dt) {
    if (!reduced) T += dt;
    const damp = Math.exp(-dt * 4.5);
    // each node drifts slowly round its rest spot (two slow sines, its own phase); springs, repulsion and link tugs
    // turn that into natural motion that the fibers follow
    const wob = (ph, A) => [Math.sin(T * .34 + ph) * A + Math.sin(T * .19 + ph * 2.3) * A * .6, Math.cos(T * .27 + ph * 1.7) * A + Math.sin(T * .16 + ph) * A * .6, Math.sin(T * .23 + ph * 3.1) * A];
    // the whole web turns slowly round the main file (about 7 minutes a turn); it pulls through the springs, so
    // groups lag, flex and settle instead of spinning like a picture
    const ca = Math.cos(T * .015), sa = Math.sin(T * .015), rot = (x, y) => [x * ca - y * sa * 1.7, x * sa / 1.7 + y * ca]; // keeps the wide oval
    for (let i = 0; i < NH; i++) {
      const h = hubs[i], [ox, oy, oz] = h.home ? [0, 0, 0] : wob(h.ph, 70), [rx, ry] = rot(h.x, h.y);
      VX[i] += (rx + ox - X[i]) * 2.2 * dt; VY[i] += (ry + oy - Y[i]) * 2.2 * dt; VZ[i] += (HZ[i] + oz - Z[i]) * 2.2 * dt;
    }
    for (let j = 0; j < notes.length; j++) { // notes keep their place round a moving hub
      const p = pos[j], k = NH + j, hi = hubOf[j], [ox, oy, oz] = wob(p.ph, 40), [rx, ry] = rot(p.x - p.h.x, p.y - p.h.y);
      VX[k] += (X[hi] + rx + ox - X[k]) * 3 * dt; VY[k] += (Y[hi] + ry + oy - Y[k]) * 3 * dt; VZ[k] += (Z[hi] + NZ[j] + oz - Z[k]) * 3 * dt;
    }
    for (const list of members) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) { // keep dots apart
      const a = NH + list[x], b = NH + list[y], dx = X[b] - X[a], dy = Y[b] - Y[a], dz = Z[b] - Z[a], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1600 || d2 < 1e-6) continue;
      const f = (1600 - d2) / 1600 * 90 * dt / Math.sqrt(d2);
      VX[a] -= dx * f; VY[a] -= dy * f; VZ[a] -= dz * f; VX[b] += dx * f; VY[b] += dy * f; VZ[b] += dz * f;
    }
    for (const [a, b] of links) { // links tug on each other, so dragging a note pulls the notes it links to
      const A = NH + a, B = NH + b, dx = (X[B] - X[A]) * .06 * dt, dy = (Y[B] - Y[A]) * .06 * dt, dz = (Z[B] - Z[A]) * .06 * dt;
      VX[A] += dx; VY[A] += dy; VZ[A] += dz; VX[B] -= dx; VY[B] -= dy; VZ[B] -= dz;
    }
    for (let i = 0; i < N; i++) {
      if (i === grab) { VX[i] = VY[i] = VZ[i] = 0; continue; }
      VX[i] *= damp; VY[i] *= damp; VZ[i] *= damp; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
    }
    if (mainI >= 0 && grab !== NH + mainI) { const h = hubOf[mainI]; X[NH + mainI] = X[h]; Y[NH + mainI] = Y[h]; Z[NH + mainI] = Z[h]; } // main file stays on its hub
  }

  // ---------- fibers, built once (shape only; positions come from the texture) ----------
  const rand = rng(31), r = (s) => (rand() - .5) * s;
  const L = []; // per vertex: idx4, c4, j4, m3 = 15 floats
  function strand(i0, i1, i2, i3, c, j, seg, bright, sway, hubEnd = 3) {
    let prev = null;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, near = hubEnd === 3 ? t : hubEnd === 0 ? 1 - t : Math.max(t, 1 - t);
      const cur = [i0, i1, i2, i3, ...c, ...j, t, bright * (.35 + .95 * near * near), sway];
      if (prev) L.push(...prev, ...cur);
      prev = cur;
    }
  }
  const side = s => [.3 + r(.2), r(s), .7 + r(.2), r(s)];
  notes.forEach((n, j) => { // note -> its hub: 3-6 hair-thin strands each, fanning out like roots
    for (let k = 0; k < 3 + Math.min(3, Math.floor(deg[j] / 5)); k++) strand(NH + j, -1, -1, hubOf[j], side(.5), [0, 0, r(10), r(10)], 12, .2, 1);
  });
  const pairs = new Map();
  for (const [a, b] of links) {
    const ha = hubOf[a], hb = hubOf[b];
    if (ha === hb) { strand(NH + a, ha, ha, NH + b, [r(120), r(120), r(120), r(120)], [0, 0, 0, 0], 14, .055, 1, 1); continue; }
    const key = Math.min(ha, hb) + '|' + Math.max(ha, hb); pairs.set(key, (pairs.get(key) || 0) + 1);
    strand(ha, -1, -1, hb, side(.25), [r(24), r(24), r(24), r(24)], 28, .14, 1.4, 1); // note links bundle into hub-to-hub cables
  }
  for (const [key, c] of pairs) { // extra hairs inside each busy cable so it reads as a bundle of filaments
    const [A, B] = key.split('|').map(Number), bow = r(.3);
    for (let k = 0; k < Math.min(40, c * 3); k++) strand(A, -1, -1, B, [.33 + r(.1), bow + r(.12), .66 + r(.1), -bow * .5 + r(.12)], [r(16), r(16), r(16), r(16)], 24, .09, 1.6, 1);
  }
  hubs.forEach((h, i) => { // long stray filaments sweeping out of each hub into the dark; they travel with it
    for (let k = 0; k < 24 + Math.sqrt(h.n) * 9; k++) {
      const a = rand() * TAU, d = 350 + rand() * 900;
      strand(i, -1, -1, i, [.3, r(.4), .7, r(.4)], [r(12), r(12), Math.cos(a) * d, Math.sin(a) * d * .7], 20, .11, 2, 0);
    }
  });
  // stars: notes (bigger with more links), then hub halos, then a fixed dust of dim specks
  const PT = [];
  notes.forEach((n, j) => PT.push(NH + j, 0, 0, .85, 12 + 34 * Math.sqrt(deg[j] / maxDeg)));
  hubs.forEach((h, i) => PT.push(i, 0, 0, .28, 240 + Math.sqrt(h.n) * 36));
  const spanR = Math.max(...hubs.map(h => h.r)) * 1.3 + 600;
  for (let k = 0; k < 1600; k++) { const a = rand() * TAU, d = Math.sqrt(rand()) * spanR; PT.push(-1, Math.cos(a) * d * 1.2, Math.sin(a) * d * .75, .12 + rand() * .3, 5 + rand() * 10); }

  // ---------- camera: orbit in 3D (drag space to turn, shift/right-drag or arrow keys to move, scroll to zoom) ----------
  const HOME_ZOOM = () => Math.min(W / (spanR * 2.3), H / (spanR * 1.45)), EYE = 2600, HOME_TILT = .32;
  const cam = { x: 0, y: 0, tz: 0, z: .4, yaw: 0, pitch: HOME_TILT, goal: null, paused: false };
  let W = 0, H = 0, DPR = 1, focus = null, sel = -1, hover = -1, raf = 0, last = performance.now(), frames = 0, fpsT = last, time = 0, drag = null, offNow = 0;
  // same projection as the shaders; s = pixels per world unit at that depth (0 when behind the eye)
  function toScreen(i) {
    let qx = X[i] - cam.x, qy = Y[i] - cam.y, qz = Z[i] - cam.tz;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    [qx, qz] = [qx * cy - qz * sy, qx * sy + qz * cy]; [qy, qz] = [qy * cp - qz * sp, qy * sp + qz * cp];
    const depth = qz + EYE; if (depth < 60) return { x: -9e3, y: -9e3, s: 0 };
    const sc = cam.z * EYE / depth; return { x: W / 2 + offNow + qx * sc, y: H / 2 - qy * sc, s: sc };
  }
  // a screen-space move (right, up) in world units, undoing the camera's turn
  function unturn(vx, vy) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const y = vy * cp, zp = -vy * sp;
    return [vx * cy + zp * sy, y, -vx * sy + zp * cy];
  }
  function flyTo(name) {
    focus = name; onFocus?.(name);
    cam.goal = name ? { z: Math.min(1.6, Math.min(W, H) / (byName.get(name).spread * 7)) } : { x: 0, y: 0, tz: 0, z: HOME_ZOOM() };
    if (reduced) { Object.assign(cam, cam.goal); cam.goal = null; }
  }

  // ---------- WebGL ----------
  const overlay = document.createElement('canvas');
  overlay.className = 'g-overlay'; overlay.setAttribute('aria-hidden', 'true');
  canvas.after(overlay);
  const ctx = overlay.getContext('2d');
  const TEX_H = Math.ceil(N / 256), texData = new Float32Array(256 * TEX_H * 4);
  for (let i = 0; i < N; i++) texData[i * 4 + 2] = BORN[i];
  let gl = null, prog = {}, vao = {}, tex = null;
  function initGL() {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const mk = (vs, fs, attrs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
      const u = {}; for (const k of ['uPos', 'uCam', 'uOrb', 'uRes', 'uTime', 'uDpr', 'uNow', 'uGrow', 'uGlow', 'uAlpha', 'uC']) u[k] = gl.getUniformLocation(p, k); return { p, u }; };
    prog = { line: mk(VS_LINE, FS_LINE, ['idx', 'c', 'j', 'm']), pt: mk(VS_PT, FS_PT, ['a', 's']) };
    const buf = (arr, sizes) => {
      const v = gl.createVertexArray(), stride = sizes.reduce((s, n) => s + n, 0); gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); o += n; });
      return { v, n: arr.length / stride };
    };
    vao = { line: buf(L, [4, 4, 4, 3]), pt: buf(PT, [4, 1]) };
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 256, TEX_H, 0, gl.RGBA, gl.FLOAT, texData);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1);
  }
  initGL();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); });
  canvas.addEventListener('webglcontextrestored', () => { initGL(); resize(); frame(); });

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 1.5); // additive overdraw costs fill rate; 1.5x keeps fibers crisp on a MacBook Air
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR; overlay.width = W * DPR; overlay.height = H * DPR;
    if (!focus && !cam.goal && W) cam.z = HOME_ZOOM();
  }

  function draw() {
    if (gl) {
      for (let i = 0; i < N; i++) { texData[i * 4] = X[i]; texData[i * 4 + 1] = Y[i]; texData[i * 4 + 3] = Z[i]; }
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, TEX_H, gl.RGBA, gl.FLOAT, texData);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
      // [program, mode, first, count, colour]
      // [program, mode, first, count, colour, size x, alpha x]: fibers, a soft glow round each note star, then all stars
      for (const [k, mode, first, count, color, glow, alpha] of [['line', gl.LINES, 0, vao.line.n, [1, .92, .8], 1, 1], ['pt', gl.POINTS, 0, notes.length, [1, .62, .4], 3.2, .16], ['pt', gl.POINTS, 0, vao.pt.n, [1, .97, .9], 1, 1]]) {
        const P = prog[k]; gl.useProgram(P.p);
        gl.uniform1i(P.u.uPos, 0); gl.uniform4f(P.u.uCam, cam.x, cam.y, cam.z, offNow); gl.uniform4f(P.u.uOrb, cam.tz, cam.yaw, cam.pitch, EYE); gl.uniform2f(P.u.uRes, W, H);
        gl.uniform1f(P.u.uTime, time); gl.uniform1f(P.u.uDpr, DPR); gl.uniform1f(P.u.uNow, now()); gl.uniform1f(P.u.uGrow, Math.max(.3, spanD * .03)); gl.uniform1f(P.u.uGlow, glow); gl.uniform1f(P.u.uAlpha, alpha); gl.uniform3f(P.u.uC, ...color);
        gl.bindVertexArray(vao[k].v); gl.drawArrays(mode, first, count);
      }
    }
    // overlay: hubs, labels, the hovered or selected note and its links
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!gl) { ctx.fillStyle = '#9aa0aa'; ctx.font = `13px ${MONO}`; ctx.fillText('This window cannot draw WebGL, so the network is hidden. Search and notes still work.', 28, H - 40); return; }
    const pick = sel >= 0 ? sel : hover;
    if (pick >= 0) {
      const a = toScreen(NH + pick);
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgb(255 122 26 / .75)'; ctx.fillStyle = '#FF9A4D';
      for (const j of adj[pick]) {
        const b = toScreen(NH + j);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 40, b.x, b.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(b.x, b.y, 2, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = '#FF7A1A'; ctx.beginPath(); ctx.arc(a.x, a.y, 7, 0, TAU); ctx.stroke();
      label(notes[pick].title, a.x + 12, a.y + 4, 12, '#fff', `${adj[pick].length} link${adj[pick].length === 1 ? '' : 's'}`);
    }
    const nowD = now();
    if (replay) {
      const d = new Date(t0 + Math.min(nowD, spanD) * DAY), count = notes.reduce((c, n, j) => c + (BORN[NH + j] <= nowD), 0);
      ctx.font = `600 15px ${MONO}`; ctx.fillStyle = '#fff'; ctx.fillText(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), W / 2 + offNow - 70, H - 96);
      ctx.font = `12px ${MONO}`; ctx.fillStyle = 'rgb(220 225 235 / .7)'; ctx.fillText(`${count} note${count === 1 ? '' : 's'}`, W / 2 + offNow - 70, H - 78);
    }
    hubs.forEach((h, i) => {
      if (BORN[i] > nowD) { h.hit = null; return; }
      const p = toScreen(i); if (!p.s) { h.hit = null; return; } const rr = h.home ? 11 : Math.max(4, Math.min(11, p.s * 18)), on = focus === h.name;
      ctx.fillStyle = '#2a2c31'; ctx.strokeStyle = on || h.home ? '#fff' : 'rgb(255 255 255 / .75)'; ctx.lineWidth = on || h.home ? 1.6 : 1.1;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = on || h.home ? '#FF7A1A' : 'rgb(255 255 255 / .9)'; ctx.beginPath(); ctx.arc(p.x, p.y, rr * .32, 0, TAU); ctx.fill();
      h.hit = { x: p.x, y: p.y, w: rr + 8 + label(h.home && mainI >= 0 ? 'home.md' : slug(h.name), p.x + rr + 8, p.y + 4, 12, on ? '#fff' : 'rgb(235 238 245 / .88)', `${h.n} note${h.n === 1 ? '' : 's'}`) };
    });
  }
  // monospace label with a dim second line, on a faint plate so it stays readable over bright fibers
  function label(text, x, y, size, color, sub) {
    ctx.font = `${size}px ${MONO}`; const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgb(0 0 0 / .72)'; ctx.fillRect(x - 3, y - size, w + 6, size + (sub ? 16 : 5));
    ctx.fillStyle = color; ctx.fillText(text, x, y);
    if (sub) { ctx.font = `10.5px ${MONO}`; ctx.fillStyle = 'rgb(200 205 215 / .6)'; ctx.fillText(sub, x, y + 13); }
    return w;
  }

  function frame(ms = performance.now()) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, (ms - last) / 1000); last = ms;
    if (replay) { // notes appear in the order they were made; each new one shoots out of its hub
      const before = now(); replay.t = Math.min(1, replay.t + dt / (reduced ? 8 : 24)); const after = now();
      for (let i = 0; i < N; i++) if (BORN[i] > before && BORN[i] <= after && i >= NH) { const h = hubOf[i - NH]; X[i] = X[h]; Y[i] = Y[h]; Z[i] = Z[h]; VX[i] = VY[i] = VZ[i] = 0; }
      if (replay.t >= 1) { replay = null; onReplay?.(false); }
    }
    if (!cam.paused) { step(dt); if (!reduced) time += dt; }
    const k = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    offNow += ((W < 900 ? 0 : focus ? -W * .15 : W * .12) - offNow) * k; // whole view right of the welcome text; a focused group left of the note panel
    const f = focus && hubI.get(byName.get(focus)); // a focused hub keeps drifting, so the camera follows it
    const gx = focus ? X[f] : cam.goal?.x ?? cam.x, gy = focus ? Y[f] : cam.goal?.y ?? cam.y, gz = focus ? Z[f] : cam.goal?.tz ?? cam.tz;
    if (focus || cam.goal) { cam.x += (gx - cam.x) * k; cam.y += (gy - cam.y) * k; cam.tz += (gz - cam.tz) * k; }
    if (cam.goal) { cam.z += (cam.goal.z - cam.z) * k; if (Math.abs(cam.goal.z - cam.z) < cam.goal.z * .002 && Math.hypot(gx - cam.x, gy - cam.y) < 1) cam.goal = null; }
    draw();
    frames++; if (ms - fpsT > 1000) { onFps?.(Math.round(frames * 1000 / (ms - fpsT))); frames = 0; fpsT = ms; }
  }

  // ---------- input: drag a dot or hub to move it (neighbours follow), drag space to pan, click to open ----------
  const at = e => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  function nodeAt(e, r = 14, labels = true) { // nearest shown note within r px, else a hub (its dot, or its label too)
    const m = at(e), nowD = now(); let best = -1, bd = r * r;
    for (let j = 0; j < notes.length; j++) { if (BORN[NH + j] > nowD) continue; const p = toScreen(NH + j), d = (p.x - m.x) ** 2 + (p.y - m.y) ** 2; if (d < bd) { bd = d; best = NH + j; } }
    if (best >= 0) return best;
    return hubs.findIndex(h => h.hit && (labels ? m.x > h.hit.x - 12 && m.x < h.hit.x + h.hit.w && Math.abs(m.y - h.hit.y) < 14 : Math.hypot(m.x - h.hit.x, m.y - h.hit.y) < 12));
  }
  canvas.addEventListener('pointerdown', e => { const n = e.shiftKey || e.button === 2 ? -1 : nodeAt(e, 7, false); drag = { x: e.clientX, y: e.clientY, moved: false, n, pan: e.shiftKey || e.button === 2 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('contextmenu', e => e.preventDefault()); // right-drag pans
  const pan = (dx, dy) => { const [x, y, z] = unturn(-dx / cam.z, dy / cam.z); cam.x += x; cam.y += y; cam.tz += z; if (focus) { focus = null; onFocus?.(null); } cam.goal = null; };
  canvas.addEventListener('pointermove', e => {
    if (!drag) { const n = nodeAt(e); hover = n >= NH ? n - NH : -1; canvas.style.cursor = n >= 0 ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    drag.moved = true; canvas.style.cursor = 'grabbing';
    if (drag.n >= 0) { grab = drag.n; const sc = toScreen(grab).s || cam.z, [x, y, z] = unturn(dx / sc, -dy / sc); X[grab] += x; Y[grab] += y; Z[grab] += z; VX[grab] = VY[grab] = VZ[grab] = 0; }
    else if (drag.pan) pan(dx, dy);
    else { cam.yaw += dx * .005; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + dy * .005)); } // turn the whole web in 3D
    drag.x = e.clientX; drag.y = e.clientY;
  });
  canvas.addEventListener('pointerup', e => {
    if (drag && !drag.moved) {
      const n = nodeAt(e);
      if (n >= NH) { sel = n - NH; onPick(notes[sel].id); }
      else if (n >= 0 && hubs[n].home && mainI >= 0) { sel = mainI; onPick(notes[mainI].id); flyTo(null); }
      else if (n >= 0) flyTo(hubs[n].name);
      else { sel = -1; onClear?.(); }
    }
    drag = null; grab = -1;
  });
  canvas.addEventListener('pointerleave', () => { hover = -1; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.goal = null; cam.z = Math.max(.05, Math.min(4, cam.z * (1 - e.deltaY * .0012))); }, { passive: false });
  // keys while the galaxy is on screen: arrows / WASD move, +/- zoom, Q/E turn
  const keys = e => {
    if (!canvas.isConnected || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), st = 60;
    const act = { arrowleft: () => pan(-st, 0), a: () => pan(-st, 0), arrowright: () => pan(st, 0), d: () => pan(st, 0), arrowup: () => pan(0, -st), w: () => pan(0, -st), arrowdown: () => pan(0, st), s: () => pan(0, st),
      '=': () => { cam.z = Math.min(4, cam.z * 1.15); }, '+': () => { cam.z = Math.min(4, cam.z * 1.15); }, '-': () => { cam.z = Math.max(.05, cam.z / 1.15); }, q: () => { cam.yaw -= .12; }, e: () => { cam.yaw += .12; } }[k];
    if (act) { e.preventDefault(); act(); }
  };
  addEventListener('keydown', keys);
  addEventListener('resize', resize);
  resize(); frame();

  return {
    select(id) { sel = idx.has(id) ? idx.get(id) : -1; if (sel >= 0 && sel !== mainI && focus !== notes[sel].cluster) flyTo(notes[sel].cluster); },
    clear() { sel = -1; },
    zoom(f) { cam.goal = { z: Math.max(.05, Math.min(4, cam.z / f)) }; },
    reset() { cam.yaw = 0; cam.pitch = HOME_TILT; flyTo(null); },
    back() { flyTo(null); },
    pause() { cam.paused = !cam.paused; return cam.paused; },
    replay() { // play the notes' history from the first note to now; call again to stop
      if (replay) { replay = null; return false; }
      replay = { t: 0 }; sel = -1; flyTo(null); return true;
    },
    stop() { cancelAnimationFrame(raf); removeEventListener('resize', resize); },
    start() { cancelAnimationFrame(raf); addEventListener('resize', resize); resize(); last = performance.now(); frame(); },
    destroy() { this.stop(); removeEventListener('keydown', keys); overlay.remove(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
