// Draws a chess board as HTML: pieces, highlights, move dots and arrows. Used by the lessons (static diagrams and puzzles) and by Play.
// The pieces are simple silhouettes drawn for Brain (no outside artwork), shared through one hidden SVG sprite.
import { Position, sqName } from './chess.js';

const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const LET = ' PNBRQK';
// Each symbol is drawn on a 45 x 45 grid. Fill and outline come from CSS (.pc-w / .pc-b).
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<symbol id="p-P" viewBox="0 0 45 45"><circle cx="22.5" cy="13.5" r="6"/><path d="M15.5 37c0-9 3-12.500 7-15 4 2.500 7 6 7 15z"/><rect x="12.500" y="36.500" width="20" height="4" rx="2"/></symbol>
<symbol id="p-R" viewBox="0 0 45 45"><path d="M12 9h4.500v3h4V9h4v3h4V9H33v9.500l-3 3v12l3 3H12l3-3v-12l-3-3z"/><rect x="10.500" y="36.500" width="24" height="4" rx="2"/></symbol>
<symbol id="p-B" viewBox="0 0 45 45"><circle cx="22.500" cy="8.500" r="3"/><path d="M22.500 11.500c-6 4-8.500 8-6 12.500 1.500 2.500 3 3.500 3 5H15c-2 2-3 4.500-3 8h21c0-3.500-1-6-3-8h-4.500c0-1.500 1.500-2.500 3-5 2.500-4.500 0-8.500-6-12.500z"/><rect x="10.500" y="36.500" width="24" height="4" rx="2"/></symbol>
<symbol id="p-N" viewBox="0 0 45 45"><path d="M13 39c0-10 1-15 7-19.500-3 0-5.500-1.500-8.500-4.500l1-4.500c2-2 3-4 3.500-6.500l3 3C22 6 28.500 6 33 11.500c4.500 5.500 5 15 4.500 27.500z"/><rect x="11" y="36.500" width="27" height="4" rx="2"/></symbol>
<symbol id="p-Q" viewBox="0 0 45 45"><circle cx="8" cy="13" r="2.600"/><circle cx="15.500" cy="9" r="2.600"/><circle cx="22.500" cy="7.500" r="2.600"/><circle cx="29.500" cy="9" r="2.600"/><circle cx="37" cy="13" r="2.600"/><path d="M8.500 15l5.500 15.500H31L36.500 15l-7 9-2-12-5 10-5-10-2 12z"/><path d="M12 31h21l2 5.500H10z"/><rect x="9.500" y="36.500" width="26" height="4" rx="2"/></symbol>
<symbol id="p-K" viewBox="0 0 45 45"><rect x="21" y="3" width="3" height="11" rx="1"/><rect x="17.500" y="6.500" width="10" height="3" rx="1"/><path d="M22.500 14c-5 0-8.500 3-8.500 6.500 0 2.500 1.500 4 3.500 5-4 2-6 6-5.500 11h21c.500-5-1.500-9-5.500-11 2-1 3.500-2.500 3.500-5 0-3.500-3.500-6.500-8.500-6.500z"/><rect x="10.500" y="36.500" width="24" height="4" rx="2"/></symbol>
</defs></svg>`;
export function ensureSprite() { if (typeof document !== 'undefined' && !document.getElementById('p-P')) document.body.insertAdjacentHTML('afterbegin', SPRITE); }

export const pieceSVG = v => `<svg class="pc ${v > 0 ? 'pc-w' : 'pc-b'}" viewBox="0 0 45 45" aria-hidden="true"><use href="#p-${LET[Math.abs(v)]}"/></svg>`;
export const pieceName = v => `${v > 0 ? 'white' : 'black'} ${NAMES[Math.abs(v)]}`;

const file = s => s & 7, rank = s => s >> 4;
const toSq = n => (typeof n === 'number' ? n : 'abcdefgh'.indexOf(n[0]) + 16 * (n[1] - 1));

export function boardHTML(posOrFen, o = {}) {
  ensureSprite();
  const pos = typeof posOrFen === 'string' ? Position.fromFEN(posOrFen) : posOrFen;
  const { flip = false, interactive = false, last = [], sel = -1, targets = [], arrows = [], marks = [], hint = null, label = 'Chess board' } = o;
  const check = o.check ? pos.k[pos.side > 0 ? 0 : 1] : -1;
  const tset = new Set(targets), mset = new Set(marks.map(toSq)), lset = new Set(last);
  let cells = '';
  for (let ri = 0; ri < 8; ri++) {
    const r = flip ? ri : 7 - ri;
    for (let fi = 0; fi < 8; fi++) {
      const f = flip ? 7 - fi : fi, s = r * 16 + f, v = pos.b[s], name = sqName(s);
      const cls = ['sq', (r + f) % 2 ? 'l' : 'd', s === sel && 'sel', lset.has(s) && 'last', tset.has(s) && (v ? 'tcap' : 'tgt'), mset.has(s) && 'mark', s === check && 'chk'].filter(Boolean).join(' ');
      const co = (fi === 0 ? `<i class="co r">${r + 1}</i>` : '') + (ri === 7 ? `<i class="co f">${'abcdefgh'[f]}</i>` : '');
      const inner = (v ? pieceSVG(v) : '') + co;
      cells += interactive
        ? `<button type="button" class="${cls}" data-sq="${name}" aria-label="${name}${v ? ' ' + pieceName(v) : ''}">${inner}</button>`
        : `<div class="${cls}">${inner}</div>`;
    }
  }
  const cx = s => (flip ? 7 - file(s) : file(s)) + .5, cy = s => (flip ? rank(s) : 7 - rank(s)) + .5;
  const all = [...arrows.map(a => [...a, 'a']), ...(hint ? [[hint[0], hint[1], 'h']] : [])];
  const svg = all.length ? `<svg class="arrows" viewBox="0 0 8 8" aria-hidden="true"><defs><marker id="ah" viewBox="0 0 4 4" refX="2.500" refY="2" markerWidth="2.400" markerHeight="2.400" orient="auto"><path d="M0 0L4 2L0 4z" fill="currentColor"/></marker></defs>${all.map(([a, b, k]) => {
    const A = toSq(a), Bq = toSq(b), x1 = cx(A), y1 = cy(A), x2 = cx(Bq), y2 = cy(Bq), L = Math.hypot(x2 - x1, y2 - y1) || 1, sh = .18;
    return `<line class="${k === 'h' ? 'hint' : ''}" x1="${x1}" y1="${y1}" x2="${x2 - (x2 - x1) / L * sh}" y2="${y2 - (y2 - y1) / L * sh}" marker-end="url(#ah)"/>`;
  }).join('')}</svg>` : '';
  return `<div class="cb ${interactive ? 'live' : ''}" role="${interactive ? 'group' : 'img'}" aria-label="${label}">${cells}${svg}</div>`;
}

// Who is where: tray of captured pieces and the material lead, worked out from the board itself.
export function captured(pos) {
  const full = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1 }, have = { 1: [0, 0], 2: [0, 0], 3: [0, 0], 4: [0, 0], 5: [0, 0] };
  for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const v = pos.b[s], t = Math.abs(v); if (t && t < 6) have[t][v > 0 ? 0 : 1]++; }
  const val = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9 };
  const lost = side => { const out = []; for (const t of [5, 4, 3, 2, 1]) { const n = Math.max(0, full[t] - have[t][side > 0 ? 0 : 1]); for (let i = 0; i < n; i++) out.push(side * t); } return out; };
  let lead = 0; for (const t of [1, 2, 3, 4, 5]) lead += val[t] * (have[t][0] - have[t][1]);
  return { whiteLost: lost(1), blackLost: lost(-1), lead };
}
