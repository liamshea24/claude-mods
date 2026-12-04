// Diagram builders for the lessons. Each returns an inline SVG string; colors and type come from CSS (.dg) so the accent color applies.
const W = 720;
let uid = 0;
const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wrap = (t, max) => { const out = []; let cur = ''; for (const w of String(t).split(' ')) { if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) out.push(cur); return out; };
const text = (x, y, t, cls = '', max = 99, lh = 16, anchor = 'middle') => { const ls = wrap(t, max); return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${ls.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${e(l)}</tspan>`).join('')}</text>`; };
const svg = (h, body, label) => { const id = 'ar' + (++uid); return `<svg class="dg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${e(label)}"><defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>${body.replace(/ARROW/g, `url(#${id})`)}</svg>`; };
const arrow = (x1, y1, x2, y2, cls = '') => `<line class="ln ${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="ARROW"/>`;

// A row of steps joined by arrows. steps: [title, caption, highlight?]
export function flow(steps, label = 'Steps') {
  const n = steps.length, gap = 34, bw = Math.floor((W - 24 - gap * (n - 1)) / n), bh = 54, y = 14;
  const max = Math.max(8, Math.floor(bw / 8.5)), subMax = Math.max(12, Math.floor(bw / 6.6));
  let body = '', h = 14 + bh + 14;
  steps.forEach(([t, sub, hi], i) => {
    const x = 12 + i * (bw + gap);
    body += `<rect class="box ${hi ? 'pop' : ''}" x="${x}" y="${y}" width="${bw}" height="${bh}" rx="12"/>${text(x + bw / 2, y + bh / 2 - (wrap(t, max).length - 1) * 8 + 5, t, 'tt', max)}`;
    if (sub) { body += text(x + bw / 2, y + bh + 20, sub, 'sm', subMax, 14); h = Math.max(h, y + bh + 20 + wrap(sub, subMax).length * 14 + 10); }
    if (i < n - 1) body += arrow(x + bw + 5, y + bh / 2, x + bw + gap - 5, y + bh / 2);
  });
  return svg(h, body, label);
}

// Steps stacked top to bottom. Good for procedures with six or more steps.
export function steps(list, label = 'Procedure') {
  const rh = 46, h = list.length * rh + 6;
  let body = '';
  list.forEach(([t, sub], i) => {
    const y = 4 + i * rh;
    body += `<circle class="box pop" cx="26" cy="${y + 20}" r="15"/><text class="tt" x="26" y="${y + 25}" text-anchor="middle">${i + 1}</text>${text(58, y + (sub ? 17 : 25), t, 'tt', 80, 16, 'start')}`;
    if (sub) body += text(58, y + 34, sub, 'sm', 96, 14, 'start');
    if (i < list.length - 1) body += `<line class="ln dim" x1="26" y1="${y + 36}" x2="26" y2="${y + rh + 4}"/>`;
  });
  return svg(h, body, label);
}

// Layers with a short description for each. layers: [name, description, highlight?]
export function stack(layers, label = 'Layers') {
  const rh = 50, h = layers.length * rh + 4;
  let body = '';
  layers.forEach(([n, d, hi], i) => { const y = 2 + i * rh; body += `<rect class="box ${hi ? 'pop' : ''}" x="8" y="${y}" width="190" height="${rh - 8}" rx="10"/>${text(103, y + (rh - 8) / 2 + 5, n, 'tt', 24)}${text(216, y + (rh - 8) / 2 - 2 + (wrap(d, 62).length > 1 ? 0 : 7), d, 'sm', 62, 15, 'start')}`; });
  return svg(h, body, label);
}

// Who sends what to whom. msgs: [from, to, text, dashed?]
export function seq(actors, msgs, label = 'Sequence') {
  const n = actors.length, step = (W - 170) / (n - 1 || 1), xs = actors.map((_, i) => n === 1 ? W / 2 : 85 + i * step), top = 14, hd = 34, rh = 46, h = top + hd + msgs.length * rh + 22;
  let body = '';
  actors.forEach((a, i) => { body += `<rect class="box" x="${xs[i] - 62}" y="${top}" width="124" height="${hd}" rx="10"/>${text(xs[i], top + 22, a, 'tt', 18)}<line class="ln dim dash" x1="${xs[i]}" y1="${top + hd}" x2="${xs[i]}" y2="${h - 8}"/>`; });
  msgs.forEach(([f, t, tx, dash], i) => {
    const y = top + hd + 30 + i * rh, x1 = xs[actors.indexOf(f)], x2 = xs[actors.indexOf(t)], mid = (x1 + x2) / 2, span = Math.abs(x2 - x1);
    body += arrow(x1 + Math.sign(x2 - x1) * 4, y, x2 - Math.sign(x2 - x1) * 4, y, dash ? 'dash' : 'pop');
    body += text(mid, y - 9 - (wrap(tx, Math.floor(span / 7.4)).length - 1) * 14, tx, 'sm', Math.floor(span / 7.4), 14);
  });
  return svg(h, body, label);
}

// Three things that pull on each other (the CIA triad).
export function triangle(items, center, label = 'Triangle') {
  const P = [[360, 56], [150, 220], [570, 220]];
  let body = `<polygon class="box" points="${P.map(p => p.join(',')).join(' ')}" fill="none"/>`;
  items.forEach(([t, d], i) => {
    const [x, y] = P[i], ty = i === 0 ? y - 26 : y + 38;
    body += `<circle class="box pop" cx="${x}" cy="${y}" r="9"/>${text(x, ty, t, 'tt', 30)}${text(x, ty + 18, d, 'sm', 34, 14)}`;
  });
  body += text(360, 168, center, 'sm', 20, 14);
  return svg(300, body, label);
}

// One thing in the middle, items around it.
export function hub(center, spokes, label = 'Overview') {
  const cx = 360, cy = 150, R = 105, n = spokes.length;
  let body = '';
  spokes.forEach(([t, d], i) => {
    const a = (-90 + i * 360 / n) * Math.PI / 180, x = cx + Math.cos(a) * 250 * .86, y = cy + Math.sin(a) * R * 1.12;
    body += `<line class="ln dim" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><rect class="box" x="${x - 78}" y="${y - 20}" width="156" height="40" rx="10"/>${text(x, y + (d ? -2 : 5), t, 'tt', 20)}${d ? text(x, y + 13, d, 'sm', 28, 12) : ''}`;
  });
  body += `<circle class="box pop" cx="${cx}" cy="${cy}" r="42"/>${text(cx, cy + 5, center, 'tt', 12)}`;
  return svg(300, body, label);
}

// ---------- hacking course ----------
export function permBits() {
  const g = [['owner', 7, 'rwx'], ['group', 5, 'r-x'], ['everyone', 4, 'r--']];
  let body = text(360, 30, 'chmod 754 report.txt', 'tt big', 40);
  g.forEach(([who, n, bits], i) => {
    const x = 130 + i * 230;
    body += `<rect class="box ${i === 0 ? 'pop' : ''}" x="${x - 90}" y="52" width="180" height="104" rx="12"/>${text(x, 76, who, 'sm', 20)}${text(x, 112, bits, 'tt big mono', 6)}${text(x, 144, ['4 + 2 + 1 = 7', '4 + 0 + 1 = 5', '4 + 0 + 0 = 4'][i], 'sm', 24)}`;
  });
  body += text(360, 186, 'r = read (4)   w = write (2)   x = run or open (1)', 'sm', 70);
  return svg(200, body, 'File permissions as numbers');
}

// ---------- car course ----------
const cyl = (x, i) => {
  const name = ['Intake', 'Compression', 'Power', 'Exhaust'][i], piston = [118, 64, 70, 64][i] , down = i === 0 || i === 2;
  const sub = ['Piston drops. Air and fuel flow in.', 'Piston rises. The mixture is squeezed.', 'Spark. The blast pushes the piston down.', 'Piston rises. Burnt gas goes out.'][i];
  const inOpen = i === 0, exOpen = i === 3;
  return `<g transform="translate(${x} 0)"><rect class="box" x="40" y="22" width="90" height="150" rx="6"/>
  <rect class="box ${i === 2 ? 'pop' : ''}" x="46" y="${piston}" width="78" height="26" rx="4"/><line class="ln dim" x1="85" y1="${piston + 26}" x2="85" y2="190"/>
  <line class="ln ${inOpen ? 'pop' : 'dim'}" x1="62" y1="${inOpen ? 36 : 22}" x2="62" y2="${inOpen ? 52 : 36}"/><line class="ln ${exOpen ? 'pop' : 'dim'}" x1="108" y1="${exOpen ? 36 : 22}" x2="108" y2="${exOpen ? 52 : 36}"/>
  ${i === 2 ? '<path class="ln pop" d="M85 24l-5 9h10l-5 9"/>' : ''}
  ${down ? `<path class="ln" d="M85 ${piston + 40}v18" marker-end="ARROW"/>` : `<path class="ln" d="M85 ${piston + 52}v-18" marker-end="ARROW"/>`}
  ${text(85, 214, `${i + 1}. ${name}`, 'tt', 16)}${text(85, 232, sub, 'sm', 20, 13)}</g>`;
};
export function fourStroke() { return svg(272, [0, 1, 2, 3].map(i => cyl(i * 172 - 20, i)).join(''), 'The four strokes of a gasoline engine'); }

export function lugStar() {
  const cx = 140, cy = 112, r = 66, order = [0, 2, 4, 1, 3];
  let body = `<circle class="box" cx="${cx}" cy="${cy}" r="100"/><circle class="box dim" cx="${cx}" cy="${cy}" r="22"/>`;
  const pts = order.map(v => { const a = (-90 + v * 72) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  pts.forEach((p, i) => { if (i < 4) body += arrow(p[0] + (pts[i + 1][0] - p[0]) * .18, p[1] + (pts[i + 1][1] - p[1]) * .18, p[0] + (pts[i + 1][0] - p[0]) * .82, p[1] + (pts[i + 1][1] - p[1]) * .82, 'dim'); });
  pts.forEach((p, i) => { body += `<circle class="box ${i === 0 ? 'pop' : ''}" cx="${p[0]}" cy="${p[1]}" r="13"/><text class="tt" x="${p[0]}" y="${p[1] + 5}" text-anchor="middle">${i + 1}</text>`; });
  body += text(470, 80, 'Tighten opposite nuts, never next-door ones. The wheel then seats flat.', 'tt', 36, 20) + text(470, 148, '1. Snug all five by hand. 2. Lower the car until the tire just touches. 3. Torque in the star order to the number in your manual.', 'sm', 46, 16);
  return svg(228, body, 'Star pattern for tightening lug nuts');
}

export function tireRotation() {
  const car = (x, lab, moves) => {
    const w = [[x - 60, 70], [x + 60, 70], [x - 60, 170], [x + 60, 170]];
    return `<rect class="box" x="${x - 44}" y="40" width="88" height="170" rx="26"/>${w.map(([wx, wy]) => `<rect class="box pop" x="${wx - 12}" y="${wy - 24}" width="24" height="48" rx="6"/>`).join('')}${moves}${text(x, 238, lab, 'tt', 30)}`;
  };
  const a = (x1, y1, x2, y2) => arrow(x1, y1, x2, y2, '');
  const fwd = a(120, 100, 120, 140) + a(240, 100, 240, 140) + a(228, 148, 132, 112) + a(132, 148, 228, 112);
  const rwd = a(490, 140, 490, 100) + a(610, 140, 610, 100) + a(502, 100, 598, 140) + a(598, 100, 502, 140);
  return svg(262, car(180, 'Front-wheel drive', fwd) + car(550, 'Rear- or all-wheel drive', rwd) + text(360, 20, 'Rotate every 5,000 to 7,500 miles', 'sm', 60), 'Tire rotation patterns');
}

export function obdCode() {
  const parts = [['P', 'Powertrain', 'engine and transmission'], ['0', 'Generic', 'same on every car'], ['3', 'Subsystem', 'ignition and misfires'], ['01', 'Specific fault', 'cylinder 1']];
  const xs = [120, 260, 400, 580];
  let body = '';
  parts.forEach(([c, t, d], i) => { body += `<text class="tt huge mono ${i === 3 ? 'accent' : ''}" x="${xs[i]}" y="70" text-anchor="middle">${c}</text><line class="ln dim" x1="${xs[i]}" y1="90" x2="${xs[i]}" y2="120"/>${text(xs[i], 146, t, 'tt', 16)}${text(xs[i], 164, d, 'sm', 22, 14)}`; });
  return svg(196, body, 'How to read the trouble code P0301');
}

export function coolingLoop() {
  const n = (x, y, t, hi) => `<rect class="box ${hi ? 'pop' : ''}" x="${x - 62}" y="${y - 22}" width="124" height="44" rx="11"/>${text(x, y + 5, t, 'tt', 16)}`;
  const body = n(150, 60, 'Engine', 1) + n(360, 60, 'Thermostat') + n(570, 60, 'Radiator') + n(360, 200, 'Water pump') +
    arrow(214, 60, 296, 60, 'pop') + arrow(424, 60, 506, 60, 'pop') +
    '<path class="ln pop" d="M570 84 V200 H428" marker-end="ARROW"/><path class="ln pop" d="M292 200 H150 V88" marker-end="ARROW"/>' +
    text(360, 108, 'Opens at about 195°F', 'sm', 30) + text(582, 150, 'Hot coolant cools here', 'sm', 14, 14, 'start') +
    text(162, 150, 'Cool coolant in', 'sm', 14, 14, 'start') + text(360, 252, 'Never open the cap on a hot engine.', 'sm', 40);
  return svg(264, body, 'The cooling loop');
}

export function chargingCircuit() {
  return flow([['Alternator', 'Spun by the belt. Makes about 14 V.', 1], ['Battery', '12.6 V resting. Stores the energy.'], ['Fuse box', 'Protects each circuit.'], ['Lights, radio, ECU', 'Everything else.']], 'How power moves in a car');
}
