// A slowly turning wireframe alloy wheel in the sidebar. It does nothing useful; it is only there to look good.
// It spins faster while you scroll or hover over it, and settles back when you stop. Still when "reduce motion" is on.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;

// Build the wheel as polylines of 3D points. The wheel's axle is the z axis.
function build() {
  const L = [], ring = (r, z, n = 72, tag = 0) => { const p = []; for (let i = 0; i <= n; i++) p.push([r * Math.cos(i / n * TAU), r * Math.sin(i / n * TAU), z]); L.push({ p, tag }); };
  const seg = (a, b, tag = 0) => L.push({ p: [a, b], tag });
  // tyre: two sidewalls and a tread band
  for (const z of [-.36, .36]) { ring(1.22, z, 96, 1); ring(.98, z * .85, 96, 1); }
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, c = Math.cos(a), s = Math.sin(a); seg([1.22 * c, 1.22 * s, -.36], [1.22 * c, 1.22 * s, .36], 1); }
  // rim barrel
  for (const z of [-.3, .3]) ring(.9, z, 80, 0);
  ring(.8, -.18, 80, 0); ring(.8, .18, 80, 0);
  // ten twin spokes from hub to rim, each a thin blade
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, b = a + .09, cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b);
    seg([.24 * cA, .24 * sA, .3], [.88 * cA, .88 * sA, .3]);
    seg([.24 * cB, .24 * sB, .3], [.88 * cB, .88 * sB, .3]);
    seg([.88 * cA, .88 * sA, .3], [.88 * cB, .88 * sB, .3]);
    seg([.24 * cA, .24 * sA, .3], [.24 * cB, .24 * sB, .3]);
  }
  // hub with five lug nuts and a centre cap
  ring(.24, .3, 40, 2); ring(.1, .34, 24, 2);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; const x = .17 * Math.cos(a), y = .17 * Math.sin(a); const p = []; for (let k = 0; k <= 6; k++) p.push([x + .034 * Math.cos(k / 6 * TAU), y + .034 * Math.sin(k / 6 * TAU), .32]); L.push({ p, tag: 2 }); }
  // brake disc and caliper behind the spokes
  ring(.62, -.02, 64, 3); ring(.3, -.02, 40, 3);
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; seg([.34 * Math.cos(a), .34 * Math.sin(a), -.02], [.6 * Math.cos(a), .6 * Math.sin(a), -.02], 3); }
  return L;
}

export function initWheel() {
  const cv = document.getElementById('wheel'); if (!cv) return;
  const ctx = cv.getContext('2d'), lines = build();
  let w = 0, h = 0, spin = 0, speed = .35, boost = 0, hover = false, last = performance.now(), raf = 0, lastY = scrollY;
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height; cv.width = Math.max(1, w * d); cv.height = Math.max(1, h * d); ctx.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  cv.parentElement.addEventListener('pointerenter', () => hover = true); cv.parentElement.addEventListener('pointerleave', () => hover = false);
  // scrolling anything (the page body or a card) revs the wheel
  addEventListener('scroll', e => { boost = Math.min(9, boost + Math.abs((e.target.scrollTop ?? scrollY) - lastY) * .02 + .6); lastY = e.target.scrollTop ?? scrollY; }, { capture: true, passive: true });

  const tiltX = -.4, tiltY = .62, cx = Math.cos(tiltX), sx = Math.sin(tiltX), cy = Math.cos(tiltY), sy = Math.sin(tiltY);
  const COL = [[236, 236, 240], [150, 155, 165], [212, 255, 58], [190, 192, 198]];
  const refreshPop = () => { const v = getComputedStyle(document.documentElement).getPropertyValue('--pop-rgb').split(',').map(Number); if (v.length === 3 && v.every(Number.isFinite)) COL[2] = v; };
  refreshPop(); addEventListener('brain-pop', refreshPop);
  let drawn = 0;
  function frame(now) {
    if (now - drawn < 30) { raf = requestAnimationFrame(frame); return; } // about 30 frames a second is plenty for a slow spin
    drawn = now;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    boost *= Math.pow(.02, dt); // eases back to idle
    const target = (calm ? 0 : .35) + boost + (hover ? 2.2 : 0);
    speed += (target - speed) * Math.min(1, dt * 4); spin += speed * dt;
    ctx.clearRect(0, 0, w, h);
    const sc = Math.min(w, h) * .335, ox = w / 2, oy = h / 2, cs = Math.cos(spin), ss = Math.sin(spin);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const { p, tag } of lines) {
      const pts = p.map(([x, y, z]) => {
        const X = x * cs - y * ss, Y = x * ss + y * cs;       // spin about the axle
        const x1 = X * cy + z * sy, z1 = -X * sy + z * cy;     // turn the wheel to show its face
        const y2 = Y * cx - z1 * sx, z2 = Y * sx + z1 * cx;    // tilt it back
        const f = 4.2 / (4.2 - z2);                             // perspective
        return [ox + x1 * sc * f, oy + y2 * sc * f, z2];
      });
      const depth = (pts[0][2] + pts[pts.length - 1][2]) / 2, a = Math.max(.12, Math.min(1, .62 + depth * .45));
      const c = COL[tag]; ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(tag === 1 ? a * .45 : a).toFixed(2)})`; ctx.lineWidth = tag === 2 ? 1.3 : tag === 1 ? .7 : 1;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
    }
    raf = requestAnimationFrame(frame);
  }
  const run = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else run(); });
  if (calm) { frame(performance.now()); cancelAnimationFrame(raf); raf = 0; } else run();
}
