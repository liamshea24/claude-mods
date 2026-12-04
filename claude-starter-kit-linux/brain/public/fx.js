// Interaction effects in the spirit of React Bits (magnet buttons, click spark, dock-style nav, split-text reveal),
// written in plain JS because Brain has no React and no build step. Every effect is off for "reduce motion" and for touch screens.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const BTN = '.btn, .chips button, .g-pill, .s-tabs button, .art-tools button';

export function initFx() {
  if (calm) return;
  // Click spark: a small burst where you press a button
  addEventListener('pointerdown', e => {
    const b = e.target.closest?.(BTN + ', .side nav a'); if (!b) return;
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('i'); s.className = 'spark';
      const a = (Math.PI * 2 * i) / 8 + Math.random() * .5, d = 16 + Math.random() * 14;
      s.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
      document.body.appendChild(s); setTimeout(() => s.remove(), 520);
    }
  }, { passive: true });
  if (!fine) return;
  // Magnet: buttons lean a few pixels toward the pointer when it is near
  addEventListener('pointermove', e => {
    document.querySelectorAll(BTN).forEach(b => {
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = e.clientX - cx, dy = e.clientY - cy;
      const near = Math.abs(dx) < r.width / 2 + 28 && Math.abs(dy) < r.height / 2 + 28;
      b.style.setProperty('--tx', near ? (dx * .14).toFixed(1) + 'px' : '0px'); b.style.setProperty('--ty', near ? (dy * .2).toFixed(1) + 'px' : '0px');
    });
    // Dock: sidebar items grow a little as the pointer gets close, like the macOS Dock
    const nav = document.querySelector('.side nav');
    if (nav) nav.querySelectorAll('a').forEach(a => {
      const r = a.getBoundingClientRect(), d = Math.abs(e.clientY - (r.top + r.height / 2)), inside = e.clientX < nav.getBoundingClientRect().right + 8;
      a.style.scale = inside ? (1 + .07 * Math.max(0, 1 - d / 80)).toFixed(3) : '1';
    });
  }, { passive: true });
}

// Split text: the words of a heading rise in one after another (call after a page is drawn)
export function splitReveal(root) {
  if (calm) return;
  root.querySelectorAll('.hero-t').forEach(el => {
    if (el.dataset.split) return; el.dataset.split = '1';
    const words = el.textContent.split(/\s+/).filter(Boolean); el.textContent = '';
    words.forEach((w, i) => { const s = document.createElement('span'); s.className = 'sw'; s.style.animationDelay = (i * 55) + 'ms'; s.textContent = w + (i < words.length - 1 ? ' ' : ''); el.appendChild(s); });
  });
}
