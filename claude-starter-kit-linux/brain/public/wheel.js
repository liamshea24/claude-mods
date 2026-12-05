// A slowly turning network brain in the sidebar: nodes and connections, with a few signals travelling along them.
// It does nothing useful; it is only there to look good. It turns faster while you scroll or hover over it, and settles
// back when you stop. Still when "reduce motion" is on. (The file keeps its old name; the shape lives in brainGeo.js.)
import { buildBrain, projectBrain } from './brainGeo.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initWheel() {
  const cv = document.getElementById('wheel'); if (!cv) return;
  // preferred: the 3D dithered brain from React Bits (WebGL). This flat network drawing is the fallback.
  const box = cv.parentElement, host = document.createElement('div'); host.style.cssText = 'position:absolute;inset:0'; box.appendChild(host);
  if (window.ReactBits?.brain?.(host)) { cv.style.display = 'none'; return; }
  host.remove();
  const ctx = cv.getContext('2d'), { pts, edges } = buildBrain({ nodes: 120, links: 3, seed: 7 });
  const nbr = pts.map(() => []); edges.forEach(([a, b], i) => { nbr[a].push([b, i]); nbr[b].push([a, i]); });
  let w = 0, h = 0, spin = 0, speed = .35, boost = 0, hover = false, last = performance.now(), raf = 0, lastY = scrollY, drawn = 0;
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height; cv.width = Math.max(1, w * d); cv.height = Math.max(1, h * d); ctx.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  cv.parentElement.addEventListener('pointerenter', () => hover = true); cv.parentElement.addEventListener('pointerleave', () => hover = false);
  // scrolling anything (the page body or a card) makes it spin faster
  addEventListener('scroll', e => { boost = Math.min(9, boost + Math.abs((e.target.scrollTop ?? scrollY) - lastY) * .02 + .6); lastY = e.target.scrollTop ?? scrollY; }, { capture: true, passive: true });

  let pop = [212, 255, 58];
  const refreshPop = () => { const v = getComputedStyle(document.documentElement).getPropertyValue('--pop-rgb').split(',').map(Number); if (v.length === 3 && v.every(Number.isFinite)) pop = v; };
  refreshPop(); addEventListener('brain-pop', refreshPop);

  // signals: a dot that walks from node to node along the connections, then picks the next one
  const sig = Array.from({ length: 7 }, (_, i) => { const from = (i * 37) % pts.length; return { from, to: nbr[from][0]?.[0] ?? from, t: i / 7, v: 1.1 + (i % 3) * .35 }; });
  const next = s => { const opts = nbr[s.to].filter(([n]) => n !== s.from); const [n] = (opts.length ? opts : nbr[s.to])[Math.floor(Math.random() * (opts.length || nbr[s.to].length))] || [s.to]; s.from = s.to; s.to = n; s.t = 0; };

  function frame(now) {
    if (now - drawn < 30) { raf = requestAnimationFrame(frame); return; } // about 30 frames a second is plenty for a slow spin
    drawn = now;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    boost *= Math.pow(.02, dt); // eases back to idle
    speed += ((calm ? 0 : .35) + boost + (hover ? 2.2 : 0) - speed) * Math.min(1, dt * 4); spin += speed * dt;
    ctx.clearRect(0, 0, w, h);
    const sc = Math.min(w * .5, h * .9) * .62, ox = w / 2, oy = h * .47, P = projectBrain(pts, spin * .45 + .3, -.25, 0).map(([x, y, z]) => [ox + x * sc, oy + y * sc, z]);
    ctx.lineCap = 'round';
    // connections, in four depth bands so the far side is dim and the near side is bright
    for (let band = 0; band < 4; band++) {
      ctx.beginPath();
      for (const [a, b] of edges) { const d = (P[a][2] + P[b][2]) / 2, k = Math.max(0, Math.min(3, Math.floor((d + 1.1) / 2.2 * 4))); if (k !== band) continue; ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); }
      ctx.strokeStyle = `rgba(220,226,236,${(.1 + band * .13).toFixed(2)})`; ctx.lineWidth = .6 + band * .22; ctx.stroke();
    }
    // nodes
    for (let i = 0; i < pts.length; i++) {
      const p = P[i], a = Math.max(.15, Math.min(1, .55 + p[2] * .5)), tw = .5 + .5 * Math.sin(now / 700 + pts[i].ph);
      ctx.fillStyle = `rgba(240,243,248,${(a * (.55 + .45 * tw)).toFixed(2)})`; ctx.beginPath(); ctx.arc(p[0], p[1], .9 + a * .9, 0, 6.283); ctx.fill();
    }
    // signals
    if (!calm) for (const s of sig) {
      s.t += dt * s.v * (1 + speed * .25); if (s.t >= 1) next(s);
      const A = P[s.from], B = P[s.to], x = A[0] + (B[0] - A[0]) * s.t, y = A[1] + (B[1] - A[1]) * s.t, a = Math.max(.35, Math.min(1, .7 + (A[2] + B[2]) * .25));
      const g = ctx.createRadialGradient(x, y, 0, x, y, 7); g.addColorStop(0, `rgba(${pop[0]},${pop[1]},${pop[2]},${a})`); g.addColorStop(1, `rgba(${pop[0]},${pop[1]},${pop[2]},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.283); ctx.fill();
      ctx.fillStyle = `rgba(${pop[0]},${pop[1]},${pop[2]},${a})`; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  const run = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else run(); });
  if (calm) { frame(performance.now()); cancelAnimationFrame(raf); raf = 0; } else run();
}
