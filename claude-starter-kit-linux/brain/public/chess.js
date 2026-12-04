// A small, complete chess engine: every rule (castling, en passant, promotion, check, mate, stalemate, the 50-move and repetition draws)
// plus a bot that searches ahead with alpha-beta. Pure functions, no DOM, so it runs in a Web Worker and in Node tests.
// Board is 0x88: square = rank * 16 + file, a1 = 0, h8 = 119. Pieces: P N B R Q K = 1..6, white positive, black negative.

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const LETTER = ' PNBRQK';
const KN = [-33, -31, -18, -14, 14, 18, 31, 33], KG = [-17, -16, -15, -1, 1, 15, 16, 17], BD = [-17, -15, 15, 17], RD = [-16, -1, 1, 16];
const F_DOUBLE = 1, F_EP = 2, F_CASTLE_K = 4, F_CASTLE_Q = 8;

export const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
export const sqNum = n => ('abcdefgh'.indexOf(n[0])) + 16 * (n[1] - 1);
export const moveStr = m => sqName(m.from) + sqName(m.to) + (m.promo ? LETTER[m.promo].toLowerCase() : '');

export class Position {
  constructor() { this.b = new Int8Array(128); this.side = 1; this.castle = 0; this.ep = -1; this.half = 0; this.full = 1; this.k = [0, 0]; this.stack = []; this.keys = []; }

  static fromFEN(fen = START) {
    const p = new Position(), [rows, side, cas, ep, half, full] = fen.trim().split(/\s+/);
    rows.split('/').forEach((row, i) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { f += +ch; continue; }
        const t = LETTER.indexOf(ch.toUpperCase()), s = (7 - i) * 16 + f++;
        p.b[s] = ch === ch.toUpperCase() ? t : -t;
        if (t === K) p.k[ch === ch.toUpperCase() ? 0 : 1] = s;
      }
    });
    p.side = side === 'b' ? -1 : 1;
    p.castle = (cas.includes('K') ? 1 : 0) | (cas.includes('Q') ? 2 : 0) | (cas.includes('k') ? 4 : 0) | (cas.includes('q') ? 8 : 0);
    p.ep = ep && ep !== '-' ? sqNum(ep) : -1;
    p.half = +half || 0; p.full = +full || 1;
    p.keys = [p.key()];
    return p;
  }

  fen() {
    let out = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const v = this.b[r * 16 + f];
        if (!v) { e++; continue; }
        if (e) { out += e; e = 0; }
        const c = LETTER[Math.abs(v)]; out += v > 0 ? c : c.toLowerCase();
      }
      if (e) out += e;
      if (r) out += '/';
    }
    const cas = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
    return `${out} ${this.side > 0 ? 'w' : 'b'} ${cas || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
  }
  // The part of the FEN that decides whether a position has happened before.
  key() { return this.fen().split(' ').slice(0, 4).join(' '); }

  attacked(sq, by) {
    const b = this.b;
    // pawns: a white pawn on s attacks s+15 and s+17
    for (const d of by > 0 ? [-15, -17] : [15, 17]) { const s = sq + d; if (!(s & 0x88) && b[s] === by * P) return true; }
    for (const d of KN) { const s = sq + d; if (!(s & 0x88) && b[s] === by * N) return true; }
    for (const d of KG) { const s = sq + d; if (!(s & 0x88) && b[s] === by * K) return true; }
    for (const d of BD) { let s = sq + d; while (!(s & 0x88)) { const v = b[s]; if (v) { if (v === by * B || v === by * Q) return true; break; } s += d; } }
    for (const d of RD) { let s = sq + d; while (!(s & 0x88)) { const v = b[s]; if (v) { if (v === by * R || v === by * Q) return true; break; } s += d; } }
    return false;
  }
  inCheck(side = this.side) { return this.attacked(this.k[side > 0 ? 0 : 1], -side); }

  pseudo(capturesOnly = false) {
    const b = this.b, me = this.side, out = [];
    const add = (from, to, piece, cap, flag = 0, promo = 0) => out.push({ from, to, piece, cap, flag, promo });
    for (let from = 0; from < 128; from++) {
      if (from & 0x88) { from += 7; continue; }
      const v = b[from]; if (!v || v * me < 0) continue;
      const t = Math.abs(v);
      if (t === P) {
        const up = 16 * me, start = me > 0 ? 1 : 6, last = me > 0 ? 6 : 1, r = from >> 4;
        const one = from + up;
        if (!capturesOnly && !b[one]) {
          if (r === last) for (const pr of [Q, R, B, N]) add(from, one, v, 0, 0, pr);
          else { add(from, one, v, 0); if (r === start && !b[one + up]) add(from, one + up, v, 0, F_DOUBLE); }
        }
        for (const d of [up - 1, up + 1]) {
          const to = from + d; if (to & 0x88) continue;
          const c = b[to];
          if (c && c * me < 0) { if (r === last) for (const pr of [Q, R, B, N]) add(from, to, v, c, 0, pr); else add(from, to, v, c); }
          else if (to === this.ep) add(from, to, v, -me * P, F_EP);
        }
      } else if (t === N || t === K) {
        for (const d of t === N ? KN : KG) {
          const to = from + d; if (to & 0x88) continue;
          const c = b[to];
          if (!c) { if (!capturesOnly) add(from, to, v, 0); } else if (c * me < 0) add(from, to, v, c);
        }
        if (t === K && !capturesOnly) {
          const home = me > 0 ? 4 : 116, kr = me > 0 ? 1 : 4, qr = me > 0 ? 2 : 8;
          if (from === home && !this.inCheck()) {
            if ((this.castle & kr) && !b[home + 1] && !b[home + 2] && b[home + 3] === me * R && !this.attacked(home + 1, -me) && !this.attacked(home + 2, -me)) add(from, home + 2, v, 0, F_CASTLE_K);
            if ((this.castle & qr) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === me * R && !this.attacked(home - 1, -me) && !this.attacked(home - 2, -me)) add(from, home - 2, v, 0, F_CASTLE_Q);
          }
        }
      } else {
        for (const d of t === B ? BD : t === R ? RD : [...BD, ...RD]) {
          let to = from + d;
          while (!(to & 0x88)) {
            const c = b[to];
            if (!c) { if (!capturesOnly) add(from, to, v, 0); } else { if (c * me < 0) add(from, to, v, c); break; }
            to += d;
          }
        }
      }
    }
    return out;
  }

  make(m) {
    const b = this.b, me = this.side;
    this.stack.push({ m, castle: this.castle, ep: this.ep, half: this.half, full: this.full, k0: this.k[0], k1: this.k[1] });
    b[m.to] = m.promo ? me * m.promo : m.piece; b[m.from] = 0;
    if (m.flag === F_EP) b[m.to - 16 * me] = 0;
    if (m.flag === F_CASTLE_K) { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = 0; }
    if (m.flag === F_CASTLE_Q) { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = 0; }
    if (Math.abs(m.piece) === K) this.k[me > 0 ? 0 : 1] = m.to;
    // castling rights vanish when a king or rook moves, or a rook is taken on its corner
    const lose = s => (s === 4 ? 3 : s === 0 ? 2 : s === 7 ? 1 : s === 116 ? 12 : s === 112 ? 8 : s === 119 ? 4 : 0);
    this.castle &= ~(lose(m.from) | lose(m.to));
    this.ep = m.flag === F_DOUBLE ? m.from + 16 * me : -1;
    this.half = Math.abs(m.piece) === P || m.cap ? 0 : this.half + 1;
    if (me < 0) this.full++;
    this.side = -me;
  }
  unmake() {
    const s = this.stack.pop(), m = s.m, b = this.b, me = -this.side;
    this.side = me; this.castle = s.castle; this.ep = s.ep; this.half = s.half; this.full = s.full; this.k[0] = s.k0; this.k[1] = s.k1;
    b[m.from] = m.piece; b[m.to] = m.flag === F_EP ? 0 : m.cap;
    if (m.flag === F_EP) b[m.to - 16 * me] = -me * P;
    if (m.flag === F_CASTLE_K) { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = 0; }
    if (m.flag === F_CASTLE_Q) { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = 0; }
  }

  legal(capturesOnly = false) {
    const me = this.side, out = [];
    for (const m of this.pseudo(capturesOnly)) { this.make(m); if (!this.attacked(this.k[me > 0 ? 0 : 1], -me)) out.push(m); this.unmake(); }
    return out;
  }

  // Take a move given as 'e2e4' or 'e7e8q' (or a move object). Returns the legal move played, or null.
  play(mv) {
    const str = typeof mv === 'string' ? mv : moveStr(mv);
    const m = this.legal().find(x => moveStr(x) === str.toLowerCase() || (!str[4] && moveStr(x) === str.toLowerCase() + 'q'));
    if (!m) return null;
    m.san = this.san(m);
    this.make(m); this.keys.push(this.key());
    return m;
  }
  undo() { if (!this.stack.length) return null; const m = this.stack[this.stack.length - 1].m; this.unmake(); this.keys.pop(); return m; }

  // Standard algebraic notation, e.g. Nf3, exd5, O-O, e8=Q+, Qh5#
  san(m) {
    let s;
    if (m.flag === F_CASTLE_K) s = 'O-O'; else if (m.flag === F_CASTLE_Q) s = 'O-O-O';
    else {
      const t = Math.abs(m.piece), file = 'abcdefgh'[m.from & 7];
      s = '';
      if (t === P) { if (m.cap) s = file + 'x'; }
      else {
        s = LETTER[t];
        const rivals = this.legal().filter(x => x.piece === m.piece && x.to === m.to && x.from !== m.from);
        if (rivals.length) {
          if (!rivals.some(x => (x.from & 7) === (m.from & 7))) s += file;
          else if (!rivals.some(x => (x.from >> 4) === (m.from >> 4))) s += (m.from >> 4) + 1;
          else s += sqName(m.from);
        }
        if (m.cap) s += 'x';
      }
      s += sqName(m.to);
      if (m.promo) s += '=' + LETTER[m.promo];
    }
    this.make(m);
    const check = this.inCheck(), any = this.legal().length > 0;
    this.unmake();
    return s + (check ? (any ? '+' : '#') : '');
  }

  insufficient() {
    const minors = []; let other = false;
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const t = Math.abs(this.b[s]); if (t === P || t === R || t === Q) other = true; else if (t === N || t === B) minors.push([t, (s & 7) + (s >> 4) & 1]); }
    if (other) return false;
    if (minors.length <= 1) return true;
    // only bishops, all on one colour of square
    return minors.every(([t, c]) => t === B && c === minors[0][1]);
  }
  repetitions() { const k = this.keys[this.keys.length - 1]; return this.keys.filter(x => x === k).length; }

  // 'play', 'checkmate', 'stalemate', or a draw reason. Also says who won.
  status() {
    const moves = this.legal();
    if (!moves.length) return this.inCheck() ? { over: true, result: 'checkmate', winner: -this.side } : { over: true, result: 'stalemate', winner: 0 };
    if (this.insufficient()) return { over: true, result: 'insufficient material', winner: 0 };
    if (this.half >= 100) return { over: true, result: 'the 50-move rule', winner: 0 };
    if (this.repetitions() >= 3) return { over: true, result: 'threefold repetition', winner: 0 };
    return { over: false, check: this.inCheck() };
  }
}

export function perft(pos, depth) {
  if (!depth) return 1;
  let n = 0;
  for (const m of pos.legal()) { pos.make(m); n += perft(pos, depth - 1); pos.unmake(); }
  return n;
}

// ---------- the bot ----------
const VAL = [0, 100, 320, 330, 500, 900, 0];
// Piece-square tables (Michniewski's "simplified evaluation function"), written rank 8 first from White's side.
const PST = {
  1: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  2: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  3: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  4: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  5: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  6: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};
const KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

// Score from the side-to-move's point of view, in centipawns.
export function evaluate(pos) {
  let score = 0, material = 0;
  const b = pos.b;
  for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const t = Math.abs(b[s]); if (t > 1 && t < 6) material += VAL[t]; }
  const endgame = material <= 2600;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const v = b[s]; if (!v) continue;
    const t = Math.abs(v), w = v > 0, f = s & 7, r = s >> 4, i = w ? (7 - r) * 8 + f : r * 8 + f;
    const tab = t === 6 && endgame ? KING_END : PST[t];
    const val = VAL[t] + tab[i];
    score += w ? val : -val;
  }
  return score * pos.side;
}

const MATE = 100000;
class Stop extends Error {}

function order(pos, moves, hint) {
  for (const m of moves) {
    m.score = (hint && moveStr(m) === hint) ? 1e6 : (m.cap ? 10 * VAL[Math.abs(m.cap)] - VAL[Math.abs(m.piece)] / 10 + 1000 : 0) + (m.promo ? VAL[m.promo] : 0);
  }
  return moves.sort((a, b) => b.score - a.score);
}

export function search(pos, { depth = 3, ms = 1500, noise = 0, hint = null } = {}) {
  const deadline = Date.now() + ms, base = pos.stack.length;
  let nodes = 0;
  const check = () => { if ((++nodes & 1023) === 0 && Date.now() > deadline) throw new Stop(); };
  const quiet = (alpha, beta, ply) => {
    check();
    const stand = evaluate(pos);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 8) return alpha;
    for (const m of order(pos, pos.legal(true))) {
      pos.make(m); const sc = -quiet(-beta, -alpha, ply + 1); pos.unmake();
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  };
  const ab = (d, alpha, beta, ply) => {
    check();
    if (pos.half >= 100) return 0;
    const moves = pos.legal();
    if (!moves.length) return pos.inCheck() ? -MATE + ply : 0;
    if (d <= 0) return quiet(alpha, beta, 0);
    for (const m of order(pos, moves)) {
      pos.make(m); const sc = -ab(d - 1, -beta, -alpha, ply + 1); pos.unmake();
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  };
  const root = pos.legal();
  if (!root.length) return null;
  const margin = noise ? 2 * noise + 1 : 0;
  let best = root[0], bestScores = root.map(m => [m, 0]), reached = 0;
  const moveSet = order(pos, root, hint);
  for (let d = 1; d <= depth; d++) {
    const scores = [];
    try {
      // Weak levels need real scores for every move that is nearly as good as the best, so widen the window by the noise.
      let top = -Infinity;
      for (const m of moveSet) {
        pos.make(m); const sc = -ab(d - 1, -Infinity, -(top - margin), 1); pos.unmake();
        scores.push([m, sc]);
        if (sc > top) top = sc;
      }
    } catch (e) { if (!(e instanceof Stop)) throw e; while (pos.stack.length > base) pos.unmake(); break; }
    scores.sort((a, b) => b[1] - a[1]);
    bestScores = scores; best = scores[0][0]; reached = d;
    moveSet.splice(0, moveSet.length, ...scores.map(x => x[0])); // best first next time round
    if (Math.abs(scores[0][1]) > MATE - 100) break; // found a forced mate
  }
  if (noise) {
    // weaker levels: jiggle each move's score, so they sometimes pick the second-best or third-best move
    let top = -Infinity;
    for (const [m, s] of bestScores) { const j = s + (Math.random() * 2 - 1) * noise; if (j > top) { top = j; best = m; } }
  }
  return { move: best, score: bestScores.find(s => s[0] === best)?.[1] ?? 0, depth: reached, nodes };
}

// The levels offered in the app.
export const LEVELS = [
  { id: 1, name: 'Beginner', note: 'Looks one move ahead and often slips up.', depth: 1, ms: 300, noise: 220 },
  { id: 2, name: 'Casual', note: 'Sees simple tactics. Makes the odd mistake.', depth: 2, ms: 600, noise: 80 },
  { id: 3, name: 'Club', note: 'Thinks a few moves ahead. Punishes free pieces.', depth: 5, ms: 2000, noise: 12 },
  { id: 4, name: 'Strong', note: 'Searches as deep as it can in about three seconds.', depth: 8, ms: 3000, noise: 0 },
];
export function botMove(fen, levelId, history = []) {
  const lv = levelId === 'hint' ? { depth: 7, ms: 1400, noise: 0 } : LEVELS.find(l => l.id === levelId) || LEVELS[1];
  const pos = Position.fromFEN(fen);
  for (const k of history) pos.keys.push(k);
  const r = search(pos, lv);
  return r && { uci: moveStr(r.move), score: r.score, depth: r.depth };
}
