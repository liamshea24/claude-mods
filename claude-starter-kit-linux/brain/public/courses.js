// The Courses tab: a course list, lessons with diagrams and quizzes, live chess puzzles, and a chess board to play against the bot.
import { COURSES } from './courses-data.js';
import { Position, sqName, sqNum, moveStr, LEVELS, botMove } from './chess.js';
import { boardHTML, captured, pieceSVG, ensureSprite } from './board.js';
import { terminalPage, toolboxPage, promptLab } from './courses-labs.js';

const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prog = () => { const p = store.get('brain.courses', {}); p.done ||= {}; p.quiz ||= {}; p.days ||= []; return p; };
const saveProg = p => store.set('brain.courses', p);
const find = id => COURSES.find(c => c.id === id);
// Learning streak: a day counts when you finish a quiz, puzzle, mission or lesson.
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const touch = () => { const p = prog(), t = ymd(new Date()); if (!p.days.includes(t)) { p.days.push(t); p.days = p.days.slice(-400); saveProg(p); } };
const streak = () => { const days = new Set(prog().days); let n = 0; const d = new Date(); if (!days.has(ymd(d))) d.setDate(d.getDate() - 1); while (days.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); } return n; };
const doneCount = c => { const p = prog(); return c.lessons.filter(l => p.done[`${c.id}/${l.id}`]).length; };
const nextLesson = c => { const p = prog(); return c.lessons.find(l => !p.done[`${c.id}/${l.id}`]) || c.lessons[0]; };

const ICON = {
  lock: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="21" width="30" height="21" rx="5"/><path d="M15 21v-6a9 9 0 0 1 18 0v6"/><circle cx="24" cy="31" r="2.600"/><path d="M24 33.500V37"/></svg>',
  wheel: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="5"/><path d="M24 6v13M24 29v13M6 24h13M29 24h13M11.500 11.500l8 8M28.500 28.500l8 8M36.500 11.500l-8 8M19.500 28.500l-8 8"/></svg>',
  spark: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l4.500 12.500L41 22l-12.500 4.500L24 39l-4.500-12.500L7 22l12.500-4.500z"/><path d="M38 34v8M34 38h8"/></svg>',
  knight: '<svg viewBox="0 0 45 45" aria-hidden="true" class="pc pc-w"><use href="#p-N"/></svg>',
};

// ---------- the page ----------
export function renderCourses(main, parts) {
  ensureSprite();
  const [, cid, lid] = parts, c = cid && find(cid);
  if (cid === 'chess' && lid === 'play') return playPage(main);
  if (cid === 'cyber' && lid === 'terminal') return terminalPage(main, { crumbs, touch });
  if (cid === 'cyber' && lid === 'toolbox') return toolboxPage(main, { crumbs, touch });
  if (c && lid) { const l = c.lessons.find(x => x.id === lid); if (l) return lessonPage(main, c, l); }
  if (c) return coursePage(main, c);
  return overview(main);
}

function overview(main) {
  const sk = streak(), nx = COURSES.map(c => ({ c, d: doneCount(c) })).filter(x => x.d > 0 && x.d < x.c.lessons.length).sort((a, b) => b.d / b.c.lessons.length - a.d / a.c.lessons.length)[0];
  main.innerHTML = `<div class="page courses">
    <header class="home-head"><div><h1>Courses</h1><p class="sub">Four courses to do a little at a time. Your progress is saved in this browser.</p></div>
      <div class="home-actions"><span class="streak" title="Days in a row with a quiz, puzzle, mission or lesson finished">${sk ? sk + '-day streak' : 'No streak yet'}</span>${nx ? `<a class="btn primary" href="#courses/${nx.c.id}/${nextLesson(nx.c).id}">Continue: ${esc(nextLesson(nx.c).title)}</a>` : ''}</div></header>
    <div class="course-grid">${COURSES.map(c => {
      const n = c.lessons.length, d = doneCount(c), mins = c.lessons.reduce((s, l) => s + l.mins, 0);
      return `<div class="card course"><span class="cicon">${ICON[c.accent]}</span><span class="ctag">${esc(c.tag)}</span><h2><a href="#courses/${c.id}">${esc(c.title)}</a></h2><p>${esc(c.blurb)}</p>
        <span class="cprog" role="img" aria-label="${d} of ${n} lessons done"><i style="width:${n ? d / n * 100 : 0}%"></i></span><span class="cmeta">${d} of ${n} lessons done · about ${mins} min</span></div>`;
    }).join('')}</div>
    <h2 class="sect">Practice</h2>
    <div class="labgrid">
      <div class="card playcard"><span class="cicon">${ICON.knight}</span><div><h3>Play chess against the bot</h3><p>Four levels, from Beginner to Strong. Take back moves, ask for a hint, and your game is saved if you leave.</p></div><a class="btn primary" href="#courses/chess/play">Play now</a></div>
      <div class="card playcard"><span class="cicon">${ICON.lock}</span><div><h3>Terminal practice</h3><p>A pretend computer with 14 missions. Learn real commands by typing them, and nothing can break.</p></div><a class="btn primary" href="#courses/cyber/terminal">Open the terminal</a></div>
      <div class="card playcard"><span class="cicon">${ICON.lock}</span><div><h3>Security toolbox</h3><p>Caesar cipher, base64, hashing and a password tester that show how the lessons really work.</p></div><a class="btn primary" href="#courses/cyber/toolbox">Open the toolbox</a></div>
    </div>
  </div>`;
}

const crumbs = (...xs) => `<nav class="crumbs" aria-label="Breadcrumb">${xs.map(([t, h]) => h ? `<a href="${h}">${esc(t)}</a>` : `<span>${esc(t)}</span>`).join('<i>/</i>')}</nav>`;

function coursePage(main, c) {
  const p = prog(), n = c.lessons.length, d = doneCount(c), nx = nextLesson(c);
  main.innerHTML = `<div class="page courses">
    ${crumbs(['Courses', '#courses'], [c.title])}
    <header class="home-head"><div><h1>${esc(c.title)}</h1><p class="sub">${esc(c.blurb)}</p></div>
      <div class="home-actions"><a class="btn primary" href="#courses/${c.id}/${nx.id}">${d ? (d >= n ? 'Review from the start' : 'Continue') : 'Start'}: ${esc(nx.title)}</a>${c.play ? '<a class="btn" href="#courses/chess/play">Play the bot</a>' : ''}${c.id === 'cyber' ? '<a class="btn" href="#courses/cyber/terminal">Terminal practice</a><a class="btn" href="#courses/cyber/toolbox">Toolbox</a>' : ''}</div></header>
    <div class="card lessons-card"><ol class="lessons">${c.lessons.map((l, i) => {
      const done = p.done[`${c.id}/${l.id}`], q = p.quiz[`${c.id}/${l.id}`];
      return `<li><a href="#courses/${c.id}/${l.id}"><span class="lchk ${done ? 'on' : ''}" aria-hidden="true">${done ? '✓' : i + 1}</span><span class="ltitle">${esc(l.title)}</span><span class="lmeta">${q ? `Quiz ${q.right}/${q.total} · ` : ''}${l.mins} min${done ? '<span class="sr"> (done)</span>' : ''}</span></a></li>`;
    }).join('')}</ol></div></div>`;
}

// ---------- lessons ----------
function block(b, i, c) {
  const [t, a, b2] = b;
  if (t === 'p') return `<p>${esc(a)}</p>`;
  if (t === 'h') return `<h3>${esc(a)}</h3>`;
  if (t === 'ul') return `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  if (t === 'code') return `<pre class="code"><code>${esc(a)}</code></pre>`;
  if (t === 'tip' || t === 'warn') return `<aside class="callout ${t}"><b>${t === 'tip' ? 'Good to know' : 'Be careful'}</b><span>${esc(a)}</span></aside>`;
  if (t === 'link') return `<p class="lesson-link"><a class="btn primary" href="${esc(a)}">${esc(b2)}</a></p>`;
  if (t === 'promptlab') return '<section class="promptlab" aria-label="Prompt builder"></section>';
  if (t === 'fig') return `<figure class="fig">${a}${b2 ? `<figcaption>${esc(b2)}</figcaption>` : ''}</figure>`;
  if (t === 'board') { const pos = Position.fromFEN(a.fen); return `<figure class="fig boardfig">${boardHTML(pos, { flip: a.flip, marks: a.marks || [], arrows: a.arrows || [], label: b2 || 'Chess position' })}${b2 ? `<figcaption>${esc(b2)}</figcaption>` : ''}</figure>`; }
  if (t === 'puzzle') return `<section class="puzzle" data-i="${i}" aria-label="Chess puzzle"><div class="pz-top"><b>Puzzle</b><span class="pz-q">${esc(a.prompt)}</span></div><div class="pz-board"></div>
    <p class="pz-msg" role="status" aria-live="polite"></p><div class="pz-btns">${a.hint ? '<button type="button" class="btn" data-pz="hint">Hint</button>' : ''}<button type="button" class="btn" data-pz="show">Show answer</button><button type="button" class="btn" data-pz="reset">Start over</button></div></section>`;
  return '';
}

function lessonPage(main, c, l) {
  const idx = c.lessons.indexOf(l), prev = c.lessons[idx - 1], next = c.lessons[idx + 1], key = `${c.id}/${l.id}`, p = prog();
  main.innerHTML = `<div class="page courses lesson">
    ${crumbs(['Courses', '#courses'], [c.title, `#courses/${c.id}`], [l.title])}
    <header class="lesson-head"><span class="ctag">${esc(c.tag)} · Lesson ${idx + 1} of ${c.lessons.length} · ${l.mins} min</span><h1>${esc(l.title)}</h1></header>
    <article class="prose">${l.blocks.map((b, i) => block(b, i, c)).join('')}</article>
    <section class="quiz card" aria-label="Quiz"><h2>Check yourself</h2>${l.quiz.map((q, qi) => `<fieldset class="q" data-q="${qi}"><legend>${esc(q[0])}</legend><div class="qopts">${q[1].map((o, oi) => `<button type="button" class="qopt" data-o="${oi}">${esc(o)}</button>`).join('')}</div><p class="qwhy" role="status" aria-live="polite" hidden></p></fieldset>`).join('')}
      <p class="qscore" id="qscore" role="status" aria-live="polite"></p></section>
    <footer class="lesson-foot"><div>${prev ? `<a class="btn" href="#courses/${c.id}/${prev.id}">Previous: ${esc(prev.title)}</a>` : `<a class="btn" href="#courses/${c.id}">Back to course</a>`}</div>
      <div><button type="button" class="btn ${p.done[key] ? '' : 'primary'}" id="markdone">${p.done[key] ? 'Completed. Undo' : 'Mark complete'}</button>${next ? `<a class="btn primary" href="#courses/${c.id}/${next.id}">Next: ${esc(next.title)}</a>` : `<a class="btn" href="#courses/${c.id}">Back to course</a>`}</div></footer>
  </div>`;
  const $ = s => main.querySelector(s);
  // quiz
  let right = 0, answered = 0;
  main.querySelectorAll('.q').forEach(f => {
    const q = l.quiz[+f.dataset.q];
    f.querySelectorAll('.qopt').forEach(btn => btn.onclick = () => {
      if (f.dataset.done) return;
      f.dataset.done = '1'; answered++;
      const ok = +btn.dataset.o === q[2]; if (ok) right++;
      f.querySelectorAll('.qopt').forEach(b => { b.disabled = true; if (+b.dataset.o === q[2]) b.classList.add('right'); });
      if (!ok) btn.classList.add('wrong');
      const w = f.querySelector('.qwhy'); w.hidden = false; w.textContent = (ok ? 'Correct. ' : 'Not quite. ') + q[3];
      if (answered === l.quiz.length) {
        $('#qscore').textContent = `You got ${right} of ${l.quiz.length}.`;
        const pp = prog(); pp.quiz[key] = { right, total: l.quiz.length }; saveProg(pp); touch();
      }
    });
  });
  $('#markdone').onclick = () => {
    const pp = prog();
    if (pp.done[key]) delete pp.done[key]; else pp.done[key] = 1;
    saveProg(pp); if (pp.done[key]) touch();
    if (pp.done[key] && next) location.hash = `courses/${c.id}/${next.id}`; else renderCourses(main, ['courses', c.id, l.id]);
  };
  main.querySelectorAll('.promptlab').forEach(promptLab);
  // puzzles
  main.querySelectorAll('.puzzle').forEach(el => puzzle(el, l.blocks[+el.dataset.i][1]));
}

// ---------- one board that handles clicks, drags and promotion, shared by puzzles and Play ----------
class Board {
  constructor(host, o) { this.host = host; this.o = o; this.sel = -1; this.targets = []; this.pending = null; this.dragFrom = null; this.suppress = false; this.wire(); }
  pos() { return this.o.pos(); }
  draw() {
    const pos = this.pos(), ex = this.o.extra?.() || {};
    this.host.innerHTML = boardHTML(pos, { interactive: true, flip: this.o.flip(), sel: this.sel, targets: this.targets, label: this.o.label || 'Chess board', check: pos.inCheck(), ...ex }) +
      (this.pending ? `<div class="promo" role="group" aria-label="Promote to">${['q', 'r', 'b', 'n'].map(k => `<button type="button" data-p="${k}" aria-label="${{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[k]}">${pieceSVG((pos.side > 0 ? 1 : -1) * ' PNBRQ'.indexOf(k.toUpperCase()))}</button>`).join('')}</div>` : '');
  }
  clear() { this.sel = -1; this.targets = []; this.pending = null; }
  select(sq) {
    const pos = this.pos(); this.sel = sq;
    this.targets = pos.legal().filter(m => m.from === sq).map(m => m.to);
    this.draw();
  }
  attempt(from, to) {
    const pos = this.pos(), ms = pos.legal().filter(m => m.from === from && m.to === to);
    if (!ms.length) { this.clear(); this.draw(); return; }
    if (ms[0].promo) { this.pending = { from, to }; this.draw(); return; }
    this.clear(); this.o.move(moveStr(ms[0]));
  }
  click(sq) {
    if (!this.o.canMove()) return;
    const pos = this.pos(), v = pos.b[sq];
    if (this.sel >= 0 && this.targets.includes(sq)) return this.attempt(this.sel, sq);
    if (v * pos.side > 0) return sq === this.sel ? (this.clear(), this.draw()) : this.select(sq);
    this.clear(); this.draw();
  }
  wire() {
    const h = this.host;
    h.addEventListener('click', e => {
      if (this.suppress) { this.suppress = false; return; }
      const pb = e.target.closest('.promo button');
      if (pb && this.pending) { const { from, to } = this.pending; this.pending = null; this.clear(); this.o.move(sqName(from) + sqName(to) + pb.dataset.p); return; }
      const b = e.target.closest('.sq'); if (b?.dataset.sq) this.click(sqNum(b.dataset.sq));
    });
    // dragging a piece is the same as click-click
    h.addEventListener('pointerdown', e => {
      const b = e.target.closest('.sq'); if (!b?.dataset.sq || !this.o.canMove() || e.button) return;
      const sq = sqNum(b.dataset.sq);
      if (this.pos().b[sq] * this.pos().side <= 0) return;
      Board.drag = { board: this, sq, x: e.clientX, y: e.clientY, ghost: null };
    });
  }
}
// One pair of window listeners serves every board, so leaving a page never leaves handlers behind.
addEventListener('pointermove', e => {
  const d = Board.drag; if (!d) return;
  if (!d.ghost && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
    const pc = d.board.host.querySelector(`[data-sq="${sqName(d.sq)}"] .pc`); if (!pc) { Board.drag = null; return; }
    d.size = pc.getBoundingClientRect().width;
    d.ghost = pc.cloneNode(true); d.ghost.classList.add('ghost'); d.ghost.style.width = d.size + 'px'; document.body.append(d.ghost);
    d.board.select(d.sq); // redraws the board, with the dots for where this piece can go
    d.board.host.querySelector(`[data-sq="${sqName(d.sq)}"] .pc`)?.style.setProperty('opacity', '.25');
  }
  if (d.ghost) { d.ghost.style.left = e.clientX - d.size / 2 + 'px'; d.ghost.style.top = e.clientY - d.size / 2 + 'px'; }
}, { passive: true });
addEventListener('pointerup', e => {
  const d = Board.drag; if (!d) return; Board.drag = null;
  if (!d.ghost) return;
  d.ghost.remove(); d.board.suppress = true; setTimeout(() => { d.board.suppress = false; }, 0);
  const to = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.sq');
  if (to?.dataset.sq && d.board.host.contains(to) && sqNum(to.dataset.sq) !== d.sq) d.board.attempt(d.sq, sqNum(to.dataset.sq)); else d.board.draw();
});
addEventListener('pointercancel', () => { const d = Board.drag; Board.drag = null; d?.ghost?.remove(); });

// ---------- puzzles inside lessons ----------
function puzzle(el, spec) {
  const host = el.querySelector('.pz-board'), msg = el.querySelector('.pz-msg');
  let pos = Position.fromFEN(spec.fen), solved = false, shown = null, last = [];
  const flip = pos.side < 0;
  const say = (t, cls = '') => { msg.textContent = t; msg.className = 'pz-msg ' + cls; };
  const board = new Board(host, {
    pos: () => pos, flip: () => flip, canMove: () => !solved, label: 'Puzzle board',
    extra: () => ({ last, hint: shown, check: false }),
    move: uci => {
      if (spec.ans.includes(uci)) {
        const m = pos.play(uci); last = [m.from, m.to]; solved = true; shown = null; touch();
        say(`Correct. ${spec.why}`, 'good'); board.draw();
      } else { say('Not quite. Look for a more forcing move, or press Hint.', 'bad'); board.draw(); }
    },
  });
  el.querySelector('[data-pz=reset]').onclick = () => { pos = Position.fromFEN(spec.fen); solved = false; shown = null; last = []; board.clear(); say(''); board.draw(); };
  el.querySelector('[data-pz=show]').onclick = () => {
    if (solved) return;
    const a = spec.ans[0]; shown = [sqNum(a.slice(0, 2)), sqNum(a.slice(2, 4))]; say(`The move is ${pos.san(pos.legal().find(m => moveStr(m) === a))}. ${spec.why}`, ''); board.draw();
  };
  const hb = el.querySelector('[data-pz=hint]'); if (hb) hb.onclick = () => say(spec.hint);
  say(pos.side > 0 ? 'White to move.' : 'Black to move.');
  board.draw();
}

// ---------- play against the bot ----------
const GAME = { pos: null, human: 1, level: 3, sans: [], last: [], thinking: false, over: null, hint: null, flip: false, id: 0, started: false };
let worker = null, workerDead = false;
function ask(fen, level) {
  const id = ++ask.n;
  if (!worker && !workerDead) { try { worker = new Worker('chess-worker.js', { type: 'module' }); } catch { workerDead = true; } }
  if (worker) {
    return new Promise(res => {
      const done = e => { if (e.data.id !== id) return; worker.removeEventListener('message', done); res(e.data); };
      worker.addEventListener('message', done);
      worker.onerror = () => { workerDead = true; worker = null; setTimeout(() => res(botMove(fen, level)), 0); };
      worker.postMessage({ id, fen, level });
    });
  }
  return new Promise(res => setTimeout(() => res(botMove(fen, level)), 30));
}
ask.n = 0;

const saveGame = () => store.set('brain.chess', { human: GAME.human, level: GAME.level, moves: GAME.pos.stack.map(s => moveStr(s.m)), flip: GAME.flip });
function newGame(human) {
  GAME.id++; GAME.pos = Position.fromFEN(); GAME.human = human; GAME.sans = []; GAME.last = []; GAME.thinking = false; GAME.over = null; GAME.hint = null; GAME.flip = human < 0;
  saveGame();
}
function loadGame() {
  if (GAME.started) return; GAME.started = true;
  const s = store.get('brain.chess', null);
  GAME.pos = Position.fromFEN(); GAME.human = s?.human ?? 1; GAME.level = s?.level ?? 3; GAME.flip = s?.flip ?? GAME.human < 0; GAME.sans = []; GAME.last = [];
  for (const u of s?.moves || []) { const m = GAME.pos.play(u); if (!m) break; GAME.sans.push(m.san); GAME.last = [m.from, m.to]; }
  checkOver();
}
function checkOver() { const st = GAME.pos.status(); GAME.over = st.over ? st : GAME.over?.result === 'resignation' ? GAME.over : null; }

function playPage(main) {
  loadGame();
  main.innerHTML = `<div class="page courses play">
    ${crumbs(['Courses', '#courses'], ['Chess', '#courses/chess'], ['Play the bot'])}
    <header class="home-head"><div><h1>Play the bot</h1><p class="sub">Click a piece, then a square, or drag it. Your game is saved here if you leave.</p></div></header>
    <div class="playgrid">
      <div class="playboard"><div class="ptray top" id="trayTop"></div><div id="board"></div><div class="ptray bottom" id="trayBot"></div></div>
      <aside class="card pside" aria-label="Game controls">
        <p class="pstatus" id="pstatus" role="status" aria-live="polite"></p>
        <div class="pctl"><span class="plabel" id="lvlLabel">Level</span><div class="chips" role="group" aria-labelledby="lvlLabel">${LEVELS.map(l => `<button type="button" data-lv="${l.id}" title="${esc(l.note)}">${l.name}</button>`).join('')}</div><p class="muted small" id="lvlNote"></p></div>
        <div class="pbtns"><button type="button" class="btn" id="bUndo">Take back</button><button type="button" class="btn" id="bHint">Hint</button><button type="button" class="btn" id="bFlip">Flip board</button><button type="button" class="btn" id="bResign">Resign</button></div>
        <div class="pctl"><span class="plabel">New game as</span><div class="pbtns"><button type="button" class="btn primary" data-new="1">White</button><button type="button" class="btn primary" data-new="-1">Black</button></div></div>
        <div class="moves" id="moves" aria-label="Moves"></div>
      </aside></div></div>`;
  const $ = s => main.querySelector(s);
  const humanTurn = () => !GAME.over && !GAME.thinking && GAME.pos.side === GAME.human;
  const board = new Board($('#board'), {
    pos: () => GAME.pos, flip: () => GAME.flip, canMove: humanTurn, label: 'Game board',
    extra: () => ({ last: GAME.last, hint: GAME.hint }),
    move: uci => humanMove(uci),
  });
  const status = () => {
    const g = GAME, o = g.over;
    if (o) return o.result === 'checkmate' ? (o.winner === g.human ? 'Checkmate. You win!' : 'Checkmate. The bot wins.') : o.result === 'resignation' ? 'You resigned.' : `Draw by ${o.result}.`;
    if (g.thinking) return 'The bot is thinking…';
    return g.pos.inCheck() ? 'Check! Your move.' : (g.pos.side === g.human ? 'Your move.' : '…');
  };
  const paint = () => {
    if (!$('#pstatus')) return; // the page was left while the bot was thinking
    board.draw();
    $('#pstatus').textContent = status(); $('#pstatus').dataset.over = GAME.over ? '1' : '';
    main.querySelectorAll('[data-lv]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.lv === GAME.level)));
    $('#lvlNote').textContent = LEVELS.find(l => l.id === GAME.level).note;
    const cap = captured(GAME.pos), tray = (pieces, lead) => pieces.map(pieceSVG).join('') + (lead > 0 ? `<b>+${lead}</b>` : '');
    const mine = GAME.human > 0 ? cap.blackLost : cap.whiteLost, theirs = GAME.human > 0 ? cap.whiteLost : cap.blackLost, lead = (GAME.human > 0 ? 1 : -1) * cap.lead;
    const humanAtBottom = (GAME.human > 0) !== GAME.flip; // the tray under the board belongs to whoever sits there
    $('#trayBot').innerHTML = humanAtBottom ? tray(mine, lead) : tray(theirs, -lead);
    $('#trayTop').innerHTML = humanAtBottom ? tray(theirs, -lead) : tray(mine, lead);
    const rows = []; for (let i = 0; i < GAME.sans.length; i += 2) rows.push(`<li><span class="mn">${i / 2 + 1}.</span><span>${esc(GAME.sans[i])}</span><span>${esc(GAME.sans[i + 1] || '')}</span></li>`);
    $('#moves').innerHTML = rows.length ? `<ol>${rows.join('')}</ol>` : '<p class="muted small">No moves yet.</p>';
    $('#moves').scrollTop = 1e6;
    $('#bUndo').disabled = !takeBack() || GAME.thinking;
    $('#bHint').disabled = !humanTurn();
    $('#bResign').disabled = !!GAME.over;
  };
  const afterMove = m => { GAME.sans.push(m.san); GAME.last = [m.from, m.to]; GAME.hint = null; checkOver(); saveGame(); };
  const botTurn = async () => {
    checkOver();
    if (GAME.over || GAME.pos.side === GAME.human) { paint(); return; }
    const id = GAME.id; GAME.thinking = true; paint();
    const t0 = Date.now(), r = await ask(GAME.pos.fen(), GAME.level);
    if (id !== GAME.id) return; // the game was reset or a move taken back meanwhile
    const wait = Math.max(0, 450 - (Date.now() - t0)); await new Promise(res => setTimeout(res, wait));
    if (id !== GAME.id) return;
    GAME.thinking = false;
    const m = r?.uci && GAME.pos.play(r.uci);
    if (m) afterMove(m);
    paint();
  };
  const humanMove = uci => { const m = GAME.pos.play(uci); if (!m) return; touch(); afterMove(m); paint(); botTurn(); };
  main.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { GAME.level = +b.dataset.lv; saveGame(); paint(); });
  main.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { newGame(+b.dataset.new); board.clear(); paint(); botTurn(); });
  $('#bFlip').onclick = () => { GAME.flip = !GAME.flip; saveGame(); paint(); };
  $('#bResign').onclick = () => { GAME.over = { over: true, result: 'resignation', winner: -GAME.human }; GAME.id++; GAME.thinking = false; paint(); };
  // how many plies "take back" removes: the bot's reply and your move, or just your move if the bot has not replied yet
  const takeBack = () => (GAME.pos.side !== GAME.human ? 1 : GAME.pos.stack.length >= 2 ? 2 : 0);
  $('#bUndo').onclick = () => {
    const n = takeBack(); if (!n) return;
    GAME.id++; GAME.thinking = false;
    for (let i = 0; i < n; i++) if (GAME.pos.undo()) GAME.sans.pop();
    const s = GAME.pos.stack[GAME.pos.stack.length - 1]; GAME.last = s ? [s.m.from, s.m.to] : [];
    GAME.over = null; GAME.hint = null; board.clear(); checkOver(); saveGame(); paint(); botTurn();
  };
  $('#bHint').onclick = async () => {
    if (!humanTurn()) return;
    const id = GAME.id; GAME.thinking = true; $('#pstatus').textContent = 'Looking for a good move…'; paint();
    const r = await ask(GAME.pos.fen(), 'hint');
    if (id !== GAME.id) return;
    GAME.thinking = false;
    if (r?.uci) GAME.hint = [sqNum(r.uci.slice(0, 2)), sqNum(r.uci.slice(2, 4))];
    paint();
  };
  paint();
  if (!GAME.over && !GAME.thinking && GAME.pos.side !== GAME.human) botTurn();
}
