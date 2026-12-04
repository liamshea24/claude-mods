// Small effects of Brain's own (dock-style nav, split-text reveal). Magnet buttons, click spark, count-up, spotlight cards and the
// shiny greeting are the real React Bits components in vendor/reactbits. Everything is off for "reduce motion" and for touch screens.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

export function initFx() {
  if (calm) return;
  // Click spark and magnet buttons come from React Bits (vendor/reactbits); without it the page just has no spark.
  if (!fine) return;
  addEventListener('pointermove', e => {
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
