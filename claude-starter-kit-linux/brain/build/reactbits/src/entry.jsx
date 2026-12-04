// Mounts real React Bits components (https://reactbits.dev) on Brain's plain-DOM pages.
// Brain draws pages with innerHTML and binds handlers on those nodes, so every component here ADOPTS the existing nodes
// (moves them inside the React tree) instead of re-creating them. Handlers, ids and later $() lookups keep working.
import React, { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import SpotlightCard from './components/SpotlightCard.jsx';
import Magnet from './components/Magnet.jsx';
import ClickSpark from './components/ClickSpark.jsx';
import CountUp from './components/CountUp.jsx';
import ShinyText from './components/ShinyText.jsx';
import DitherVeil from './components/DitherVeil.jsx';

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

function mount(host, element) {
  const root = createRoot(host);
  flushSync(() => root.render(element));
  roots.add({ root, host });
}

// A host that takes the place of `el` in the page without affecting layout.
function takePlace(el) {
  const host = document.createElement('div');
  host.style.display = 'contents'; host.dataset.rb = '1';
  el.replaceWith(host);
  return host;
}

const attrsOf = el => { const s = {}; if (el.getAttribute('style')) el.getAttribute('style').split(';').forEach(p => { const i = p.indexOf(':'); if (i > 0) s[p.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = p.slice(i + 1).trim(); }); return s; };

function sweep() {
  roots.forEach(r => { if (!r.host.isConnected) { roots.delete(r); queueMicrotask(() => r.root.unmount()); } });
}

function cards(scope) {
  scope.querySelectorAll('.card, .hero, .metrics').forEach(el => {
    if (el.dataset.rbDone) return;
    const host = takePlace(el);
    const nodes = [...el.childNodes], cls = el.className, id = el.id, style = attrsOf(el), hidden = el.hidden;
    const props = {};
    if (id) props.id = id;
    if (hidden) props.hidden = true;
    mount(host, <SpotlightCard className={`${cls} rb-card`} style={{ '--spotlight-card-border': 'transparent', ...style }} {...props}
      theme="dark" spotlightColor="#ffffff" intensity={0.14} spotlightSize={260} borderGlow={0.7} softness={0.8} proximity={60} flare={!calm}>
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

// The painting banner: the current painting as a 1-bit dither that the pointer burns through to full colour.
function veils(scope) {
  scope.querySelectorAll('.veil[data-src]').forEach(el => {
    if (el.dataset.rbDone) return; el.dataset.rbDone = '1';
    const slot = el.querySelector('.veil-art'); if (!slot) return;
    mount(slot, <DitherVeil src={el.dataset.src} fit="cover" pattern="bayer" pixelSize={2} brightness={0.14} palette="duotone" inkColor="#060606" paperColor="#e9e9ec"
      contrast={1.45} revealRadius={150} softness={0.7} linger={1.4} rim={0.28} rimColor={pop()} wander={!calm} clickBurst />);
  });
}

function greeting(scope) {
  const h = scope.querySelector('.home-head h1'); if (!h || h.dataset.rbDone) return;
  h.dataset.rbDone = '1'; h.classList.add('rb');
  const text = h.textContent;
  mount(h, <ShinyText text={text} color="#f1f1f3" shineColor={pop()} speed={3.2} disabled={calm} shineWidth={26} softness={0.9} />);
}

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

let fresh = false;
function enhance(scope, { animate = fresh } = {}) {
  fresh = false; sweep();
  cards(scope); veils(scope); magnets(scope); numbers(scope, animate); greeting(scope);
}

// Re-run whenever the page body is replaced (page changes, and Brain's own background refresh).
function watch(main) {
  new MutationObserver(() => enhance(main)).observe(main, { childList: true });
  enhance(main);
}

window.ReactBits = { enhance, watch, sparkLayer, markFresh: () => { fresh = true; } };
