'use client';

// A real 3D brain, drawn in a shader (ray-marched, so it is a true solid with folds, a cerebellum and a brainstem),
// shaded in the look of React Bits' DitherVeil: an ordered dither in a few flat tones. The pointer "burns through"
// the dither to smooth shading, like it does on DitherVeil. Built on the same library (ogl) as the other effects.
import { useEffect, useRef } from 'react';
import { Renderer, Program, Mesh, Triangle } from 'ogl';

const VERT = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSpin;
uniform float uCell;
uniform float uBurn;
uniform vec2 uMouse;
uniform vec3 uAccent;
out vec4 fragColor;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float ridge(vec3 p) { return 1.0 - abs(2.0 * vnoise(p) - 1.0); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-4); }

// the folds of the cortex: thin winding grooves (the contour lines of warped noise) between wide ridges. 1 on a ridge, 0 in a groove
float fold(vec3 p) {
  vec3 q = p * 3.5;
  q += 0.55 * vec3(vnoise(q * 1.3 + 4.0), vnoise(q * 1.3 + 9.0), vnoise(q * 1.3 + 2.0));
  float n = vnoise(q) * 0.7 + vnoise(q * 2.1 + 7.0) * 0.3;
  return smoothstep(0.0, 0.075, abs(n - 0.5));
}
float coarse(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float d = sdEll(q - vec3(0.41, 0.05, 0.03), vec3(0.52, 0.60, 0.96));        // the two halves
  d = smin(d, sdEll(q - vec3(0.44, -0.20, 0.22), vec3(0.36, 0.27, 0.50)), 0.14); // temporal lobes
  d = smin(d, sdEll(p - vec3(0.0, -0.42, -0.80), vec3(0.46, 0.24, 0.32)), 0.06); // cerebellum
  vec3 a = vec3(0.0, -0.28, -0.20), ba = vec3(0.0, -0.62, -0.18), pa = p - a;
  d = smin(d, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - 0.095, 0.08); // brainstem
  return max(d, 0.035 * smoothstep(-0.30, 0.12, p.y) - abs(p.x));              // the groove between the halves
}
float map(vec3 p) {
  float d = coarse(p);
  if (d > 0.07) return d - 0.02;
  // folds on the cerebrum; the cerebellum and the brainstem get fine ridges instead
  float away = smoothstep(0.0, 0.14, sdEll(p - vec3(0.0, -0.42, -0.80), vec3(0.46, 0.24, 0.32)));
  float stemZone = (1.0 - smoothstep(0.10, 0.20, abs(p.x))) * smoothstep(-0.26, -0.38, p.y);
  float cbl = 0.010 * sin(p.y * 70.0) * (1.0 - stemZone);
  float fine = mix(cbl, 0.05 * (0.5 - fold(p)), away * (1.0 - stemZone));
  return d + fine;
}
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); }
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - 0.5 * uRes) / uRes.y * 1.22;
  mat3 M = rotX(-0.28) * rotY(uSpin);                       // world -> object
  vec3 ro = M * vec3(0.0, 0.0, 3.2), rd = M * normalize(vec3(uv * 1.05, -1.6));
  // skip rays that miss a bounding sphere
  float b = dot(ro, rd), c = dot(ro, ro) - 1.55, h = b * b - c;
  if (h < 0.0) { fragColor = vec4(0.0); return; }
  float t = -b - sqrt(h), tmax = -b + sqrt(h);
  bool hit = false; vec3 p = ro;
  for (int i = 0; i < 70; i++) {
    p = ro + rd * t; float d = map(p);
    if (d < 0.0025) { hit = true; break; }
    t += d * 0.7; if (t > tmax) break;
  }
  if (!hit) { fragColor = vec4(0.0); return; }
  vec2 e = vec2(0.006, 0.0);
  vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
  vec3 L = normalize(M * vec3(-0.55, 0.7, 0.75));
  float diff = max(dot(n, L), 0.0), rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.4);
  float occ = 0.45 + 0.55 * mix(1.0, fold(p), smoothstep(-0.32, -0.12, p.y));
  float lum = clamp((0.10 + 0.95 * diff) * occ + 0.30 * rim, 0.0, 1.0);

  // the dither: a few flat tones picked by an ordered threshold (this is the DitherVeil look)
  float th = bayer8(floor(frag / uCell));
  float lvl = floor(lum * 3.0 + th);
  vec3 ink = vec3(0.30, 0.34, 0.42), mid = vec3(0.66, 0.70, 0.78), paper = vec3(0.96, 0.97, 1.0);
  vec3 col = lvl < 0.5 ? vec3(0.07, 0.08, 0.11) : lvl < 1.5 ? ink : lvl < 2.5 ? mid : paper;
  float alpha = lvl < 0.5 ? 0.55 : 1.0;
  // a band of activity sweeps over the surface in the accent colour
  float fire = smoothstep(0.80, 1.0, sin(dot(p, vec3(0.55, 0.35, 1.0)) * 5.2 - uTime * 1.7));
  if (fire * 0.9 > th && lvl > 0.5) col = uAccent; // dithered, so the band fades out in dots
  if (rim > 0.62 && lvl > 1.5) col = mix(col, uAccent, 0.85);
  // the pointer burns through the dither to smooth shading
  float dist = length(frag - uMouse) / uRes.y, burn = uBurn * (1.0 - smoothstep(0.16, 0.30, dist));
  vec3 smooth_ = mix(vec3(0.05, 0.06, 0.08), uAccent, 0.15 + 0.85 * lum) * (0.35 + 0.9 * lum) + vec3(0.9) * pow(diff, 14.0) * 0.5;
  col = mix(col, smooth_, burn); alpha = mix(alpha, 1.0, burn);
  fragColor = vec4(col * alpha, alpha);
}`;

const toRgb = () => {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--pop-rgb').split(',').map(Number);
  return v.length === 3 && v.every(Number.isFinite) ? v.map(n => n / 255) : [0.83, 1, 0.23];
};

export default function BrainDither({ calm = false, cell = 2 }) {
  const host = useRef(null);
  useEffect(() => {
    const box = host.current; if (!box) return undefined;
    let renderer, program, mesh, raf = 0, dead = false;
    try { renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: false, dpr: Math.min(window.devicePixelRatio || 1, 1.5) }); }
    catch { return undefined; }
    const gl = renderer.gl, canvas = gl.canvas; gl.clearColor(0, 0, 0, 0);
    canvas.style.cssText = 'width:100%;height:100%;display:block'; canvas.className = 'bd'; box.appendChild(canvas);
    program = new Program(gl, { vertex: VERT, fragment: FRAG, transparent: true, depthTest: false, uniforms: {
      uRes: { value: [1, 1] }, uTime: { value: 0 }, uSpin: { value: 0.7 }, uCell: { value: cell }, uBurn: { value: 0 }, uMouse: { value: [-999, -999] }, uAccent: { value: toRgb() } } });
    mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    const U = program.uniforms;
    let spin = 0.7, speed = 0.3, boost = 0, hover = false, burn = 0, mx = -999, my = -999, last = performance.now(), drawn = 0, visible = true, lastY = scrollY;
    const fit = () => { const r = box.getBoundingClientRect(); if (r.width < 2) return; renderer.setSize(r.width, r.height); U.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight]; U.uCell.value = cell * renderer.dpr; };
    const ro = new ResizeObserver(fit); ro.observe(box); fit();
    const move = e => { const r = box.getBoundingClientRect(); mx = (e.clientX - r.left) * renderer.dpr; my = (r.bottom - e.clientY) * renderer.dpr; };
    const enter = () => { hover = true; }, leave = () => { hover = false; mx = my = -999; };
    box.addEventListener('pointermove', move); box.addEventListener('pointerenter', enter); box.addEventListener('pointerleave', leave);
    const onScroll = e => { boost = Math.min(9, boost + Math.abs((e.target.scrollTop ?? scrollY) - lastY) * 0.02 + 0.6); lastY = e.target.scrollTop ?? scrollY; };
    addEventListener('scroll', onScroll, { capture: true, passive: true });
    const onPop = () => { U.uAccent.value = toRgb(); }; addEventListener('brain-pop', onPop);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }, { threshold: 0 }); io.observe(box);
    const draw = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      boost *= Math.pow(0.02, dt);
      speed += ((calm ? 0 : 0.3) + boost + (hover ? 1.4 : 0) - speed) * Math.min(1, dt * 4); spin += speed * dt;
      burn += ((mx > -900 ? 1 : 0) - burn) * Math.min(1, dt * 6);
      U.uTime.value = now / 1000; U.uSpin.value = spin; U.uBurn.value = burn; U.uMouse.value = [mx, my];
      renderer.render({ scene: mesh });
    };
    const loop = () => {
      if (raf || dead || calm) return;
      const tick = now => { raf = 0; if (dead || document.hidden || !visible) return; raf = requestAnimationFrame(tick); if (now - drawn < 33) return; drawn = now; draw(now); };
      last = performance.now(); raf = requestAnimationFrame(tick);
    };
    const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else loop(); }; document.addEventListener('visibilitychange', vis);
    if (calm) draw(performance.now()); else loop();
    return () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('scroll', onScroll, { capture: true }); removeEventListener('brain-pop', onPop);
      document.removeEventListener('visibilitychange', vis); box.removeEventListener('pointermove', move); box.removeEventListener('pointerenter', enter); box.removeEventListener('pointerleave', leave);
      canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [calm, cell]);
  return <div ref={host} className="brain-dither" style={{ width: '100%', height: '100%' }} aria-hidden="true" />;
}
