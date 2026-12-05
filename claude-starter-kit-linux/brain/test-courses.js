import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, perft, START, search, botMove, LEVELS, moveStr } from './public/chess.js';
import { COURSES } from './public/courses-data.js';

test('chess engine counts every legal move correctly (perft)', () => {
  assert.equal(perft(Position.fromFEN(START), 4), 197281);
  assert.equal(perft(Position.fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 3), 97862); // castling, en passant, pins
  assert.equal(perft(Position.fromFEN('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), 3), 9467); // promotions
});

test('notation, castling and game endings', () => {
  const p = Position.fromFEN();
  const sans = 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6 d7c6 e1g1'.split(' ').map(m => p.play(m).san);
  assert.deepEqual(sans, ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6', 'dxc6', 'O-O']);
  assert.equal(p.play('e1e2'), null, 'illegal moves are refused');
  const fool = Position.fromFEN();
  for (const m of 'f2f3 e7e5 g2g4 d8h4'.split(' ')) fool.play(m);
  assert.deepEqual([fool.status().result, fool.status().winner], ['checkmate', -1]); // fool's mate: Black wins
  assert.equal(Position.fromFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').status().result, 'stalemate');
  assert.equal(Position.fromFEN('8/8/4k3/8/8/4K3/8/8 w - - 0 1').status().result, 'insufficient material');
  const r = Position.fromFEN(); for (const m of 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'.split(' ')) r.play(m);
  assert.equal(r.status().result, 'threefold repetition');
});

test('taking a move back restores the position exactly', () => {
  const p = Position.fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), before = p.fen();
  for (const m of p.legal()) { p.make(m); p.unmake(); assert.equal(p.fen(), before); }
});

test('the bot takes a mate in one, a free queen, and never plays an illegal move', () => {
  assert.equal(botMove('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 3).uci, 'a1a8');
  assert.equal(botMove('rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 3).uci, 'f3h4');
  const p = Position.fromFEN();
  for (let i = 0; i < 40 && !p.status().over; i++) assert.ok(p.play(botMove(p.fen(), LEVELS[i % 3].id).uci));
  assert.ok(search(Position.fromFEN(), { depth: 2, ms: 500 }).move);
});

test('every course lesson is well formed and every puzzle has a legal answer', () => {
  assert.deepEqual(COURSES.map(c => c.id), ['chess', 'cyber', 'car', 'ai']);
  for (const c of COURSES) {
    assert.equal(c.lessons.length, 8);
    assert.equal(new Set(c.lessons.map(l => l.id)).size, c.lessons.length, 'lesson ids are unique');
    for (const l of c.lessons) {
      assert.ok(l.blocks.length >= 3 && l.quiz.length >= 2, `${c.id}/${l.id} has content and a quiz`);
      for (const [q, opts, ans] of l.quiz) { assert.ok(q && opts.length >= 2 && ans >= 0 && ans < opts.length, `${l.id}: quiz answer in range`); }
      for (const [t, a] of l.blocks) {
        if (t === 'board') assert.doesNotThrow(() => Position.fromFEN(a.fen));
        if (t === 'puzzle') {
          for (const u of a.ans) assert.ok(Position.fromFEN(a.fen).play(u), `${l.id}: ${u} is legal in ${a.fen}`);
          assert.ok(a.why && a.prompt);
        }
        if (t === 'fig') assert.ok(a.startsWith('<svg') && a.includes('</svg>'));
      }
    }
  }
});

test('the mate-in-one puzzles really end the game, and the tactic puzzles are what the bot would play too', () => {
  const lesson = id => COURSES[0].lessons.find(l => l.id === id);
  const puzzles = id => lesson(id).blocks.filter(b => b[0] === 'puzzle').map(b => b[1]);
  for (const id of ['mates']) for (const z of puzzles(id)) { const p = Position.fromFEN(z.fen); p.play(z.ans[0]); assert.equal(p.status().result, 'checkmate', z.fen); }
  const back = puzzles('tactics2')[1], p = Position.fromFEN(back.fen); p.play(back.ans[0]); assert.equal(p.status().result, 'checkmate');
  for (const id of ['tactics1', 'tactics2', 'train']) for (const z of puzzles(id)) {
    const r = botMove(z.fen, 'hint');
    assert.ok(z.ans.includes(r.uci), `${id}: bot plays ${r.uci}, lesson says ${z.ans}`);
  }
  assert.equal(moveStr(Position.fromFEN(START).legal()[0]).length >= 4, true);
});

import { Shell, MISSIONS, checkAnswer } from './public/term.js';
test('the practice terminal: every mission can be solved with its hint, and answers are right', async () => {
  const sh = new Shell(), run = async l => (await sh.run(l)).out;
  assert.equal(await run('pwd'), '/home/student');
  assert.ok((await run('ls -a')).includes('.secret'));
  assert.equal((await run('cat logs/access.log | grep 404 | wc -l')).trim().split(' ')[0], String(sh.lab.count404), 'naive grep 404 gives the right count');
  assert.equal((await run('grep -c " 404 " logs/access.log')), String(sh.lab.count404));
  assert.equal((await run('grep "Accepted password" logs/auth.log')).split('\n').length, 1);
  assert.match(await run('./projects/hello.sh'), /Permission denied/);
  await run('chmod +x projects/hello.sh'); assert.match(await run('./projects/hello.sh'), /FLAG\{scripts_need_x/);
  assert.match(await run('find ~ -name flag.txt'), /backup\/flag\.txt/);
  assert.match(await run('cat downloads/mystery.b64 | base64 -d'), /FLAG\{base64/);
  assert.equal(await run("cat downloads/cipher.txt | tr 'D-ZA-C' 'A-Z'"), 'THE KEY IS UNDER THE MAT');
  assert.match(await run('echo -n hunter2 | sha256sum'), /^f52fbd32b2b3b86ff88ef6c490628285f482af15ddcb29541f94bcf526a3f6c7/);
  await run('grep "Failed password" logs/auth.log > failed.txt'); assert.ok(sh.node('failed.txt').data.includes('Failed password'));
  assert.equal(await run('head -n 2 logs/auth.log | wc -l'), '2');
  assert.match(await run('nmap lab.local'), /3306\/tcp\s+open\s+mysql/);
  assert.match(await run('nmap 8.8.8.8'), /only simulates the lab/);
  assert.match(await run('rm -r /home/student'), /refusing/);
  assert.match(await run('nonsense'), /command not found/);
  assert.deepEqual(sh.complete('cat wel').hits, ['welcome.txt']);
  // every mission has a check or an answer, and the answer ones accept the right answer only
  for (const m of MISSIONS) assert.ok(m.check || m.answer, m.id);
  const m = MISSIONS.find(x => x.id === 'pipe'); assert.ok(checkAnswer(m, String(sh.lab.count404), sh)); assert.ok(!checkAnswer(m, '1', sh));
});
