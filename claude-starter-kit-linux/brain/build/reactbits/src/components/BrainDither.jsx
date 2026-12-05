'use client';

// The sidebar head. It is drawn in the dither look of React Bits' DitherVeil (an ordered dither in a few flat tones), and
// where the pointer comes close the head dissolves, dot by dot, into see-through and shows the brain inside.
// Two pictures (brain-head.png, brain-inside.png) share one outline; nothing turns. Built on ogl like the other effects.
import { useEffect, useRef } from 'react';
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl';

const VERT = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D tHead;
uniform sampler2D tBrain;
uniform vec2 uRes;
uniform vec2 uImg;
uniform float uTime;
uniform float uCell;
uniform float uReveal;
uniform float uRadius;
uniform vec2 uMouse;
uniform vec3 uAccent;
out vec4 fragColor;

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  float scale = min(uRes.x / uImg.x, uRes.y / uImg.y) * 0.98;
  vec2 uv = (frag - 0.5 * uRes) / (scale * uImg) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { fragColor = vec4(0.0); return; }

  vec4 h = texture(tHead, uv), b = texture(tBrain, uv);
  float th = bayer8(floor(frag / uCell));
  // how see-through the head is here: a soft disc around the pointer, broken up by the dither so the edge is made of dots
  float d = length(frag - uMouse) / uRadius;
  float r = uReveal * (1.0 - smoothstep(0.30, 1.0, d));
  bool open = r + (th - 0.5) * 0.7 > 0.5;

  vec3 ink = vec3(0.06, 0.07, 0.09), mid = vec3(0.50, 0.55, 0.64), paper = vec3(0.94, 0.96, 1.0);
  vec3 col = vec3(0.0); float alpha = 0.0;

  // the head, as a three-tone dither
  float lh = h.r;
  if (open) lh *= 0.30;                               // a ghost of the skull around the brain
  float lv = floor(lh * 3.0 + th);
  col = lv < 0.5 ? ink : lv < 1.5 ? mid : paper;
  alpha = h.a * (lv < 0.5 ? 0.5 : 1.0);
  // the outline of the head stays visible while it is see-through
  vec2 o = 2.5 / (scale * uImg);
  float amin = min(min(texture(tHead, uv + vec2(o.x, 0.0)).a, texture(tHead, uv - vec2(o.x, 0.0)).a), min(texture(tHead, uv + vec2(0.0, o.y)).a, texture(tHead, uv - vec2(0.0, o.y)).a));
  float edge = h.a * (1.0 - amin);
  if (open && edge > 0.5) { col = mix(mid, uAccent, 0.35); alpha = 1.0; }

  // the brain, in the accent colour, in four tones. A band of activity runs over it.
  if (open && b.a > 0.5) {
    float fire = smoothstep(0.86, 1.0, sin(uv.x * 11.0 + uv.y * 7.0 - uTime * 1.8));
    float lb = clamp(b.r * 1.05 + 0.40 * fire, 0.0, 1.0);
    float lq = floor(lb * 4.0 + th);
    vec3 c0 = vec3(0.03, 0.05, 0.03), c1 = uAccent * 0.40, c2 = uAccent * 0.82, c3 = mix(uAccent, vec3(1.0), 0.70);
    col = lq < 0.5 ? c0 : lq < 1.5 ? c1 : lq < 2.5 ? c2 : c3;
    alpha = 1.0;
  }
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
    let renderer, raf = 0, dead = false, ready = false;
    try { renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: false, dpr: Math.min(window.devicePixelRatio || 1, 1.5) }); }
    catch { return undefined; }
    const gl = renderer.gl, canvas = gl.canvas; gl.clearColor(0, 0, 0, 0);
    canvas.style.cssText = 'width:100%;height:100%;display:block'; canvas.className = 'bd'; box.appendChild(canvas);
    const tex = () => new Texture(gl, { minFilter: gl.LINEAR, magFilter: gl.LINEAR, generateMipmaps: false, premultiplyAlpha: false });
    const tHead = tex(), tBrain = tex();
    const program = new Program(gl, { vertex: VERT, fragment: FRAG, transparent: true, depthTest: false, uniforms: {
      tHead: { value: tHead }, tBrain: { value: tBrain }, uRes: { value: [1, 1] }, uImg: { value: [430, 438] }, uTime: { value: 0 }, uCell: { value: cell },
      uReveal: { value: 0 }, uRadius: { value: 80 }, uMouse: { value: [-999, -999] }, uAccent: { value: toRgb() } } });
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    const U = program.uniforms;
    let loaded = 0;
    const load = (t, src) => { const im = new Image(); im.onload = () => { t.image = im; if (++loaded === 2) { U.uImg.value = [im.naturalWidth, im.naturalHeight]; ready = true; if (calm) draw(performance.now()); else loop(); } }; im.src = src; };
    load(tHead, 'brain-head.png'); load(tBrain, 'brain-inside.png');

    let reveal = 0, mx = -999, my = -999, near = false, last = performance.now(), drawn = 0, visible = true;
    const fit = () => { const r = box.getBoundingClientRect(); if (r.width < 2) return; renderer.setSize(r.width, r.height); U.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight]; U.uCell.value = cell * renderer.dpr; U.uRadius.value = Math.min(gl.drawingBufferWidth, gl.drawingBufferHeight) * 0.46; if (ready && calm) draw(performance.now()); };
    const ro = new ResizeObserver(fit); ro.observe(box); fit();
    const move = e => { const r = box.getBoundingClientRect(); mx = (e.clientX - r.left) * renderer.dpr; my = (r.bottom - e.clientY) * renderer.dpr; near = true; };
    const leave = () => { near = false; };
    box.addEventListener('pointermove', move); box.addEventListener('pointerenter', move); box.addEventListener('pointerleave', leave);
    const onPop = () => { U.uAccent.value = toRgb(); if (ready && calm) draw(performance.now()); }; addEventListener('brain-pop', onPop);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }, { threshold: 0 }); io.observe(box);

    function draw(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, t = now / 1000;
      if (calm) { U.uMouse.value = [W * 0.52, H * 0.60]; U.uReveal.value = 1; }
      else {
        // with no pointer near, a see-through patch drifts slowly over the head so the brain still shows (and on a phone)
        const tx = near ? mx : W * (0.52 + 0.22 * Math.sin(t * 0.45)), ty = near ? my : H * (0.60 + 0.12 * Math.sin(t * 0.31 + 1));
        const cur = U.uMouse.value; U.uMouse.value = cur[0] < -900 ? [tx, ty] : [cur[0] + (tx - cur[0]) * Math.min(1, dt * (near ? 14 : 3)), cur[1] + (ty - cur[1]) * Math.min(1, dt * (near ? 14 : 3))];
        reveal += ((near ? 1 : 0.8) - reveal) * Math.min(1, dt * 5); U.uReveal.value = reveal;
      }
      U.uTime.value = t;
      renderer.render({ scene: mesh });
    }
    function loop() {
      if (raf || dead || calm || !ready) return;
      const tick = now => { raf = 0; if (dead || document.hidden || !visible) return; raf = requestAnimationFrame(tick); if (now - drawn < 33) return; drawn = now; draw(now); };
      last = performance.now(); raf = requestAnimationFrame(tick);
    }
    const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else loop(); }; document.addEventListener('visibilitychange', vis);
    return () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('brain-pop', onPop);
      document.removeEventListener('visibilitychange', vis); box.removeEventListener('pointermove', move); box.removeEventListener('pointerenter', move); box.removeEventListener('pointerleave', leave);
      canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [calm, cell]);
  return <div ref={host} className="brain-dither" style={{ width: '100%', height: '100%' }} aria-hidden="true" />;
}
