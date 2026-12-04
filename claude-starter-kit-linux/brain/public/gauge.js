// A clean ring meter as inline SVG: a thin track, a lit arc and a small dot at the tip. 270 degrees, like a dial, without the chrome.
// The lit colour comes from CSS (--lit), so flags (warn, crit, ok) and the accent colour apply without redrawing.
const pt = (r, a) => { const t = a * Math.PI / 180; return [50 + r * Math.sin(t), 50 - r * Math.cos(t)]; };
const f = n => (Math.round(n * 100) / 100).toString();

// value/max: how far the arc fills (0 to 1). size: '' (small) or 'xl'. flag: '', 'warn', 'crit', 'ok'.
// center: HTML shown in the middle of the ring (a number and a unit). labels, redline and wordmark are accepted and ignored (older callers).
export function gauge(value, max, { size = '', flag = '', center = '' } = {}) {
  const p = Math.max(0, Math.min(1, (+value || 0) / (max || 1))), rot = -135 + p * 270, A0 = -135, A1 = 135;
  const [x0, y0] = pt(40, A0), [x1, y1] = pt(40, A1), arc = `M${f(x0)} ${f(y0)}A40 40 0 1 1 ${f(x1)} ${f(y1)}`;
  let ticks = '';
  if (size === 'xl') for (let i = 0; i <= 54; i++) { const a = A0 + 270 * i / 54, [xa, ya] = pt(47.5, a), [xb, yb] = pt(i % 9 === 0 ? 44 : 45.6, a); ticks += `<line x1="${f(xa)}" y1="${f(ya)}" x2="${f(xb)}" y2="${f(yb)}"${i % 9 === 0 ? ' class="mj"' : ''}/>`; }
  return `<span class="gauge ring ${size} ${flag}" style="--p:${f(p)}" aria-hidden="true"><svg viewBox="0 0 100 100">
  <g class="ticks">${ticks}</g>
  <path d="${arc}" pathLength="100" class="trk"/>
  <path d="${arc}" pathLength="100" class="lit" style="stroke-dasharray:${f(p * 100)} 100"/>
  <g class="needle" style="--rot:${f(rot)}deg"><circle class="head" cx="50" cy="10" r="3.6"/></g>
</svg>${center}</span>`;
}
