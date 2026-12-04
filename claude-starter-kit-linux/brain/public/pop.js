// The single accent colour ("pop") on Brain's black and white pages. Stored in this browser; a swatch row in the sidebar changes it.
export const POPS = [['Volt', '#D4FF3A', '#0b0c08'], ['Ice', '#6FD3FF', '#04121a'], ['Hot', '#FF3D81', '#1a0610'], ['Ember', '#FF7A1A', '#1a0d03'], ['White', '#F2F2F3', '#0b0b0c']];
let cur = POPS[0];
try { const s = globalThis.localStorage?.getItem('brain.pop'); cur = POPS.find(p => p[0] === s) || cur; } catch {}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const popCSS = () => cur[1];
export const popRGB = () => hex(cur[1]).map(v => v / 255); // 0..1, for WebGL
function apply() {
  if (typeof document === 'undefined') return; // loaded by the tests, no page
  const r = document.documentElement.style, [R, G, B] = hex(cur[1]);
  r.setProperty('--pop', cur[1]); r.setProperty('--pop-rgb', `${R},${G},${B}`); r.setProperty('--on-pop', cur[2]);
}
apply();
export function initPop(onChange) {
  const host = document.getElementById('swatches'); if (!host) return;
  const draw = () => { host.innerHTML = POPS.map(p => `<button type="button" style="--c:${p[1]}" aria-label="Accent colour ${p[0]}" aria-pressed="${p === cur}" data-pop="${p[0]}"></button>`).join('') + `<span>${cur[0]}</span>`; };
  draw();
  host.addEventListener('click', e => {
    const b = e.target.closest('button[data-pop]'); if (!b) return;
    cur = POPS.find(p => p[0] === b.dataset.pop); try { localStorage.setItem('brain.pop', cur[0]); } catch {}
    apply(); draw(); dispatchEvent(new Event('brain-pop')); onChange?.();
  });
}
