// Mounts real React Bits components (https://reactbits.dev) on Brain's plain-DOM pages.
// Brain draws pages with innerHTML and binds handlers on those nodes, so every component here ADOPTS the existing nodes
// (moves them inside the React tree) instead of re-creating them. Handlers, ids and later $() lookups keep working.
import React, { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import SpotlightCard from './components/SpotlightCard.jsx';
import BrainDither from './components/BrainDither.jsx';
import Magnet from './components/Magnet.jsx';
import ClickSpark from './components/ClickSpark.jsx';
import CountUp from './components/CountUp.jsx';
import ShinyText from './components/ShinyText.jsx';
import Silk from './components/Silk.jsx';
import Aurora from './components/Aurora.jsx';
import Iridescence from './components/Iridescence.jsx';
import Galaxy from './components/Galaxy.jsx';
import Threads from './components/Threads.jsx';
import LightRays from './components/LightRays.jsx';
import DarkVeil from './components/DarkVeil.jsx';
import GlassSurface from './components/GlassSurface.jsx';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const roots = new Set();
const pop = () => getComputedStyle(document.documentElement).getPropertyValue('--pop').trim() || '#D4FF3A';

// Renders a holder that moves the given DOM nodes inside itself.
function Adopt({ nodes, as: Tag = 'div' }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const h = ref.current; nodes.forEach(n => h.appendChild(n)); }, [nodes]);
  return <Tag ref={ref} style={{ display: 'contents' }} />;
}

// element may be a function so the tree can be drawn again (used when the glass drops its refraction on a slow machine)
const redraws = new Set();
function mount(host, element) {
  const root = createRoot(host), build = typeof element === 'function' ? element : () => element;
  const draw = () => flushSync(() => root.render(build()));
  draw();
  roots.add({ root, host, draw });
  if (typeof element === 'function') redraws.add(draw);
}

// A host that takes the place of `el` in the page without affecting layout.
function takePlace(el) {
  const host = document.createElement('div');
  host.style.display = 'contents'; host.dataset.rb = '1';
  el.replaceWith(host);
  return host;
}

// ---- Liquid Glass (React Bits GlassSurface) ----
// Chromium bends what is behind the panel (SVG displacement); other browsers get the frosted version of the same look.
// If the machine is slow while the pointer moves, the bending is switched off and the frosted look stays.
// "Smooth" (the default) draws panels as plain translucent CSS, which is cheap. "Fancy" adds the bending glass layer and blur, which looks richer but
// asks a lot of the graphics chip, so it is opt-in. The sidebar button switches between them.
let fancy = false; try { fancy = localStorage.getItem('brain.glass') === 'fancy'; } catch {}
let refract = fancy;
const radiusOf = el => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16;
function Glass({ radius, panel }) {
  if (!fancy) return null;
  return <GlassSurface width="100%" height="100%" borderRadius={radius} borderWidth={0.06} brightness={55} opacity={0.93} blur={panel ? 10 : 8} displace={0.4}
    backgroundOpacity={panel ? 0.05 : 0.09} saturation={1.5} distortionScale={panel ? -150 : -90} redOffset={0} greenOffset={8} blueOffset={16}
    refraction={panel && refract} style={{ position: 'absolute', inset: 0, zIndex: -1 }} />;
}
// Puts a glass layer inside an existing element, behind its content.
function glassIn(el, { panel = false } = {}) {
  if (el.dataset.rbg) return; el.dataset.rbg = '1'; el.classList.add('rb-g');
  const host = document.createElement('span'); host.className = 'rb-gl'; host.setAttribute('aria-hidden', 'true'); el.prepend(host);
  const r = radiusOf(el); mount(host, () => <Glass radius={r} panel={panel} />);
}
function glassShell() {
  const side = document.querySelector('.side'); if (side && !side.dataset.rbg) { glassIn(side, { panel: true }); side.classList.add('rb-side'); }
  document.querySelectorAll('.top .search, #artbtn, .side-quick').forEach(el => glassIn(el));
}
function glassButtons(scope) {
  scope.querySelectorAll('.btn, .chips button, .s-tabs button, .wk, .bell, .s-add summary').forEach(el => { if (!el.closest('.rb-gl')) glassIn(el); });
}
// slow machine? measure frame gaps while the pointer is moving, and drop the bending if they are long
(function guard() {
  let last = 0, n = 0, sum = 0, waiting = false;
  addEventListener('pointermove', () => {
    if (waiting || !refract || !fancy) return; waiting = true;
    requestAnimationFrame(t => { waiting = false; if (last && t - last < 100) { sum += t - last; n++; if (n >= 80) { if (sum / n > 30) { refract = false; try { localStorage.setItem('brain.refract', 'off'); } catch {} redraws.forEach(f => f()); } n = 0; sum = 0; } } last = t; });
  }, { passive: true });
})();

const attrsOf = el => { const s = {}; if (el.getAttribute('style')) el.getAttribute('style').split(';').forEach(p => { const i = p.indexOf(':'); if (i > 0) s[p.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = p.slice(i + 1).trim(); }); return s; };

function sweep() {
  roots.forEach(r => { if (!r.host.isConnected) { roots.delete(r); redraws.delete(r.draw); queueMicrotask(() => r.root.unmount()); } });
}

function cards(scope) {
  scope.querySelectorAll('.card, .hero, .metrics, .s-list').forEach(el => {
    if (el.dataset.rbDone) return;
    const host = takePlace(el);
    const nodes = [...el.childNodes], cls = el.className, id = el.id, style = attrsOf(el), hidden = el.hidden;
    const radius = radiusOf(el), props = {};
    if (id) props.id = id;
    if (hidden) props.hidden = true;
    mount(host, () => <SpotlightCard className={`${cls} rb-card`} style={{ '--spotlight-card-border': 'transparent', ...style }} {...props}
      theme="dark" spotlightColor="#ffffff" intensity={0.14} spotlightSize={260} borderGlow={0.7} softness={0.8} proximity={60} flare={!calm}>
      <Glass radius={radius} panel />
      <Adopt nodes={nodes} />
    </SpotlightCard>);
  });
}

function magnets(scope) {
  if (calm || !fine) return;
  scope.querySelectorAll('.home-actions .btn, .actions .btn, .chips button').forEach(btn => {
    if (btn.closest('[data-rb-magnet]')) return;
    const host = takePlace(btn); host.style.display = 'inline-block'; host.dataset.rbMagnet = '1';
    mount(host, <Magnet padding={60} magnetStrength={4} maxOffset={10} exclusive={false}><Adopt nodes={[btn]} as="span" /></Magnet>);
  });
}

function numbers(scope, animate) {
  scope.querySelectorAll('.metric b, .dial-n').forEach(el => {
    const m = el.textContent.trim().match(/^(\d+)(%?)$/); if (!m || el.dataset.rbDone) return;
    const to = +m[1]; el.dataset.rbDone = '1';
    if (to < 2) return;
    mount(el, <CountUp to={to} from={animate && !calm ? 0 : to} duration={1.1} suffix={m[2]} trigger="load" />);
  });
}

function greeting(scope) {
  const h = scope.querySelector('.home-head h1'); if (!h || h.dataset.rbDone) return;
  h.dataset.rbDone = '1'; h.classList.add('rb');
  const text = h.textContent;
  mount(h, <ShinyText text={text} color="#f1f1f3" shineColor={pop()} speed={3.2} disabled={calm} shineWidth={26} softness={0.9} />);
}

// The page background: the current painting as a DitherVeil. The pointer burns through the 1-bit dither to the picture.
// The veil sits behind the page, so pointer events are passed on to it from the window.
let bgRoot = null, bgHost = null, bgSrc = '';
// ---- animated backgrounds (React Bits). Drawn small and stretched up: they are soft, so nobody can tell, and it costs a fraction of the work. ----
const LOW = 0.6;
const BG = {
  silk: () => <Silk color="#5d6068" sheenColor="#ffffff" speed={3} scale={1.15} noiseIntensity={1.1} sheen={0.55} depth={0.5} glow={0.25} dpr={LOW} />,
  aurora: () => <Aurora colorStops={[pop(), '#ffffff', '#5b616b']} amplitude={1} blend={0.6} speed={0.7} height={0.6} glow={0.5} layers={2} dpr={LOW} />,
  iridescence: () => <Iridescence color={[0.3, 0.3, 0.34]} speed={0.5} resolution={0.4} brightness={1.05} amplitude={0.12} />,
  galaxy: () => <Galaxy saturation={0} density={0.8} starSpeed={0.25} glowIntensity={0.25} layers={3} dpr={LOW} starColors={['#ffffff', pop()]} />,
  threads: () => <Threads color={[0.9, 0.9, 0.95]} accentColor={[...(getComputedStyle(document.documentElement).getPropertyValue('--pop-rgb').split(',').map(n => +n / 255))]} amplitude={1.5} lineCount={60} speed={0.5} brightness={1.1} />,
  rays: () => <LightRays raysColor="#ffffff" raysSpeed={0.7} lightSpread={0.6} rayLength={3} glow={0.5} intensity={0.9} maxDevicePixelRatio={LOW} />,
  darkveil: () => <DarkVeil color={pop()} speed={0.4} quality={0.4} dpr={LOW} brightness={0.9} />,
};
let bgKind = null, bgRedraw = null;
function background(kind) {
  if (!BG[kind]) kind = 'silk';
  const host = document.getElementById('bgart'); if (!host) return false;
  let ok = false; try { ok = !!document.createElement('canvas').getContext('webgl2') || !!document.createElement('canvas').getContext('webgl'); } catch {}
  if (!ok) return false;
  if (!bgRoot) {
    bgHost = document.createElement('div'); bgHost.className = 'veilbg'; host.prepend(bgHost); bgRoot = createRoot(bgHost);
    addEventListener('brain-pop', () => bgRedraw?.());
  }
  bgKind = kind;
  bgRedraw = () => flushSync(() => bgRoot.render(<React.Fragment key={bgKind}>{BG[bgKind]()}</React.Fragment>));
  bgRedraw();
  document.documentElement.classList.add('has-veil');
  return true;
}
function setGlass(on) {
  fancy = !!on; refract = fancy;
  try { localStorage.setItem('brain.glass', fancy ? 'fancy' : 'smooth'); } catch {}
  document.documentElement.classList.toggle('lite', !fancy);
  redraws.forEach(f => f());
}
document.documentElement.classList.toggle('lite', !fancy);

let spark = null;
function sparkLayer() {
  if (calm || spark) return;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999';
  document.body.appendChild(host);
  const ref = React.createRef(); spark = ref;
  const root = createRoot(host), draw = () => flushSync(() => root.render(<ClickSpark ref={ref} sparkColor={[pop(), '#ffffff']} sparkCount={8} sparkRadius={26} sparkSize={12} duration={520} shape="line" />));
  draw(); addEventListener('brain-pop', draw);
  addEventListener('pointerdown', e => {
    if (e.target.closest?.('.btn, .chips button, .g-pill, .s-tabs button, .art-tools button, .side nav a')) ref.current?.spark(e.clientX, e.clientY);
  }, { passive: true });
}

// The 3D dithered brain in the sidebar. Returns false (and the page falls back to its flat drawing) when WebGL is missing.
let brainRoot = null;
function brain(host) {
  let ok = false; try { ok = !!document.createElement('canvas').getContext('webgl2'); } catch {}
  if (!ok || !host) return false;
  if (!brainRoot) { brainRoot = createRoot(host); flushSync(() => brainRoot.render(<BrainDither calm={calm} />)); }
  return true;
}

let fresh = false;
function enhance(scope, { animate = fresh } = {}) {
  fresh = false; sweep(); glassShell();
  cards(scope); glassButtons(scope); magnets(scope); numbers(scope, animate); greeting(scope);
}

// Re-run whenever the page body is replaced (page changes, and Brain's own background refresh).
function watch(main) {
  new MutationObserver(() => enhance(main)).observe(main, { childList: true });
  enhance(main);
}

window.ReactBits = { enhance, watch, sparkLayer, background, brain, setGlass, glass: () => fancy, markFresh: () => { fresh = true; } };
