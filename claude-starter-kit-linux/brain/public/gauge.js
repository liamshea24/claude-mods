// Instrument gauge as inline SVG, in the style of hypercar and watch dials: machined bezel, knurled edge,
// sunburst face, tick scale with a red zone, a lit arc, a lume-tipped needle and a glass reflection.
// The shared gradients live once in index.html (#g-bezel, #g-face, #g-glass, #g-metal).
const pt = (r, a) => { const t = a * Math.PI / 180; return [50 + r * Math.sin(t), 50 - r * Math.cos(t)]; };
const f = n => (Math.round(n * 100) / 100).toString();

// value/max: how far the needle swings (0 to 1). size: '' (small, 64px) or 'xl'. flag: '', 'warn', 'crit', 'ok' (colour of the lit arc).
// labels: five numbers around the scale (defaults to 0 .. max). center: HTML shown in the lower face (a digital window).
export function gauge(value, max, { size = '', flag = '', labels = null, redline = true, center = '', wordmark = false } = {}) {
  const p = Math.max(0, Math.min(1, (+value || 0) / (max || 1))), rot = -135 + p * 270, A0 = -135, A1 = 135;
  const arc = r => { const [x0, y0] = pt(r, A0), [x1, y1] = pt(r, A1); return `M${f(x0)} ${f(y0)}A${r} ${r} 0 1 1 ${f(x1)} ${f(y1)}`; };
  const nice = v => Number.isInteger(v) ? String(v) : v.toFixed(1);
  const lab = labels || [0, 1, 2, 3, 4].map(i => nice(max * i / 4));
  let ticks = '', nums = '', rays = '';
  for (let i = 0; i <= 40; i++) {
    const a = A0 + 270 * i / 40, major = i % 10 === 0, mid = i % 5 === 0, hot = redline && i / 40 > 0.8;
    const [x0, y0] = pt(41, a), [x1, y1] = pt(major ? 34 : mid ? 36 : 38, a);
    ticks += `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" class="${major ? 'mj' : mid ? 'md' : ''}${hot ? ' hot' : ''}"/>`;
    if (major) { const [x, y] = pt(27, a); nums += `<text x="${f(x)}" y="${f(y + 2)}">${lab[i / 10]}</text>`; }
  }
  if (size === 'xl') for (let i = 0; i < 48; i++) { const [x, y] = pt(43, i * 7.5); rays += `<line x1="50" y1="50" x2="${f(x)}" y2="${f(y)}"/>`; }
  return `<span class="gauge ${size} ${flag}" style="--p:${f(p)}" aria-hidden="true"><svg viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="49.5" fill="url(#g-bezel)"/>
  <circle cx="50" cy="50" r="47.8" class="knurl"/>
  <circle cx="50" cy="50" r="45" fill="#07080a"/>
  <circle cx="50" cy="50" r="44.2" class="chamfer"/>
  <circle cx="50" cy="50" r="43" fill="url(#g-face)"/>
  <g class="rays">${rays}</g>
  <path d="${arc(30)}" pathLength="100" class="trk"/>
  <path d="${arc(30)}" pathLength="100" class="lit" style="stroke-dasharray:${f(p * 100)} 100"/>
  ${ticks}<g class="nums">${nums}</g>
  ${wordmark ? '<text x="50" y="31" class="wm">BRAIN</text>' : ''}
  <g class="needle" style="--rot:${f(rot)}deg"><path d="M49.1 52 L50 11 L50.9 52Z" class="hand"/><path d="M49.2 53 L50.8 53 L50.5 60 L49.5 60Z" class="hand"/><rect x="49.45" y="13" width=".9" height="9" class="lume"/></g>
  <circle cx="50" cy="50" r="3.4" fill="url(#g-metal)"/><circle cx="50" cy="50" r="1.2" fill="#0a0b0d"/>
  <ellipse cx="36" cy="25" rx="27" ry="14" transform="rotate(-32 36 25)" fill="url(#g-glass)"/>
</svg>${center}</span>`;
}
