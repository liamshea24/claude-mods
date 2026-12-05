import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { parseNote, clusterOf, buildIndex, homeSummary, handler, listNotes, garden } from './server.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-'));
const vault = path.join(tmp, 'vault'), projects = path.join(tmp, 'projects');
const w = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
w(path.join(vault, 'Home.md'), '# Hi\n> [!abstract] Right now\n> - see [[proj-a|A]]\n\nbody');
w(path.join(vault, '30 Projects/proj-a.md'), '---\nname: proj-a\nstatus: live\n---\nlinks [[Home]] and [[mem-x]] and [[nope]]');
w(path.join(vault, '.obsidian/hidden.md'), '[[Home]]');
w(path.join(projects, '-Users-x-foo/memory/x.md'), '---\nname: mem-x\n---\nmemory [[proj-a#Heading]]');

test('parses frontmatter and wikilinks', () => {
  const n = parseNote('---\nname: a\ntype: "user"\n---\n[[B|alias]] ![[C#h]] [[D^x]]');
  assert.deepEqual(n.fm, { name: 'a', type: 'user' });
  assert.deepEqual(n.links, ['B', 'C', 'D']);
});
test('cluster names drop number prefixes', () => {
  assert.equal(clusterOf('30 Projects/x.md'), 'Projects');
  assert.equal(clusterOf('Home.md'), 'Home');
});
test('index links vault notes to Claude memory both ways, skips hidden folders', () => {
  const ix = buildIndex(vault, projects, path.join(tmp, 'none'));
  assert.equal(ix.notes.length, 3);
  const a = ix.byId.get('v/30 Projects/proj-a.md'), m = ix.notes.find(n => n.cluster === 'Claude project memory');
  assert.deepEqual(a.links.sort(), [m.id, 'v/Home.md'].sort());
  assert.ok(a.backlinks.includes(m.id));
  assert.equal(a.resolve.nope, undefined);
  assert.deepEqual(homeSummary(ix).lines, ['- see [[proj-a|A]]']);
});
test('server refuses path traversal and foreign hosts', async () => {
  const srv = http.createServer(handler).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const port = srv.address().port;
  const get = (p, host = 'localhost') => new Promise(r => http.get({ port, path: p, headers: { host } }, res => { res.resume(); r(res.statusCode); }));
  assert.equal(await get('/..%2fserver.js'), 404);
  assert.equal(await get('/api/note?id=../../etc/passwd'), 404);
  assert.equal(await get('/api/ping', 'evil.example'), 403);
  assert.equal(await get('/api/ping'), 200);
  srv.close();
});

test('note paths stay inside the notes folder and out of hidden folders', async () => {
  const { safeRel } = await import('./server.js');
  assert.ok(safeRel('Daily/2026-11-17.md'));
  for (const bad of ['../x.md', '/etc/x.md', '.obsidian/x.md', 'a/.git/x.md', 'Daily/x.txt', 'Daily/../../x.md']) assert.equal(safeRel(bad), null, bad);
});
test('writes need Brain\'s own origin and JSON', async () => {
  const srv = http.createServer(handler).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const port = srv.address().port;
  const send = headers => new Promise(r => {
    const q = http.request({ port, path: '/api/task-done', method: 'POST', headers: { host: 'localhost', ...headers } }, res => { res.resume(); r(res.statusCode); });
    q.end('{"id":"x","done":true}');
  });
  assert.equal(await send({ origin: 'https://evil.example', 'content-type': 'application/json' }), 403);
  assert.equal(await send({ origin: `http://localhost:${port}`, 'content-type': 'text/plain' }), 403);
  assert.equal(await send({ origin: `http://localhost:${port}`, 'content-type': 'application/json' }), 404); // unknown task id, nothing written
  srv.close();
});

test('live Canvas status is laid over the routine tasks', async () => {
  const { cache, liveSchool, schoolData } = await import('./server.js');
  const t = schoolData().tasks.find(x => x.id.startsWith('canvas-') && !x.done);
  if (!t) return; // no Canvas task synced on this machine
  cache.set('canvas', { at: Date.now(), value: { connected: true, at: 'now', grades: [], items: [
    { id: t.id, title: t.title, cls: t.cls, due: t.due, submitted: true, missing: false },
    { id: 'canvas-1-999', title: 'Brand new from Canvas', cls: 'X', due: '2099-01-01', submitted: false, missing: true },
  ] } });
  const s = await liveSchool();
  assert.equal(s.tasks.find(x => x.id === t.id).done, true);
  assert.equal(s.tasks.find(x => x.id === 'canvas-1-999').missing, true);
  cache.clear();
});

test('Canvas UTC due times stay on the local day', async () => {
  const { localDay } = await import('./server.js');
  process.env.TZ = 'America/New_York';
  assert.equal(localDay('2026-11-19T04:59:59Z'), '2026-11-18'); // 11:59 PM Eastern
  assert.equal(localDay(null), '');
});

test('a forwarded Classroom email turns into class, title and due date', async () => {
  const { parseClassroomMail } = await import('./server.js');
  const raw = 'Subject: New assignment: "Unit 6-10 Test"\r\nDate: Mon, 16 Nov 2026 13:14:00 -0500\r\nContent-Type: multipart/alternative; boundary=x\r\n\r\n--x\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nNotification settings\r\nExample Class - 3 - Teacher\r\nNEW ASSIGNMENT\r\nUnit 6-10 Test\r\nDue Nov 18\r\nhttps://classroom.google.com/c/abc/a/def/details\r\n--x--';
  const m = parseClassroomMail(raw);
  assert.equal(m.kind, 'new assignment'); assert.equal(m.title, 'Unit 6-10 Test');
  assert.equal(m.cls, 'Example Class - 3 - Teacher'); assert.equal(m.due, '2026-11-18');
  assert.ok(m.link.startsWith('https://classroom.google.com/c/abc'));
});
test('listNotes filters like Bases, garden finds orphans and broken links', () => {
  const gv = fs.mkdtempSync(path.join(tmp, 'g-'));
  w(path.join(gv, '50 Wiki/Concepts/Attention.md'), '---\ntype: concept\ntags: [wiki, ml/transformers]\n---\nsee [[Tokens]] and [[Missing idea]] and [[pic.png]]');
  w(path.join(gv, '50 Wiki/Concepts/Tokens.md'), '---\ntype: concept\n---\n#wiki body');
  w(path.join(gv, 'Lonely.md'), 'no links');
  w(path.join(gv, '90 Templates/Idea.md'), 'template, ignored by garden');
  const ix = buildIndex(gv, path.join(tmp, 'none'), path.join(tmp, 'none'));
  assert.deepEqual(listNotes(ix, { tag: 'wiki' }).map(n => n.title).sort(), ['Attention', 'Tokens']);
  assert.deepEqual(listNotes(ix, { tag: 'ml' }).map(n => n.title), ['Attention']);
  assert.deepEqual(listNotes(ix, { folder: '50 Wiki', where: { type: 'Concept' } }).length, 2);
  assert.equal(listNotes(ix, { folder: '50 Wik' }).length, 0);
  const g = garden(ix);
  assert.deepEqual(g.orphans.map(n => n.title), ['Lonely']);
  assert.deepEqual(g.noOutLinks.map(n => n.title), ['Tokens']);
  assert.deepEqual(g.unresolved.map(u => u.link), ['Missing idea']);
  assert.deepEqual(g.noType.map(n => n.title), ['Lonely']);
});

test('ranked search puts notes with every word and title hits first', async () => {
  const { rankSearch } = await import('./server.js');
  const ix = { notes: [
    { id: 'a', title: 'Galaxy look', cluster: 'X', body: 'fibers' },
    { id: 'b', title: 'Other', cluster: 'X', body: 'a galaxy with a look of fibers and galaxy look again' },
    { id: 'c', title: 'Third', cluster: 'X', body: 'only galaxy here' },
    { id: 'd', title: 'None', cluster: 'X', body: 'nothing' } ] };
  const r = rankSearch(ix, 'galaxy look');
  assert.deepEqual(r.map(h => h.id), ['a', 'b', 'c']);
  assert.equal(rankSearch(ix, '  ').length, 0);
});

test('rename rewrites [[links]] and keeps alias, heading and embeds', async () => {
  const { rewriteLinks } = await import('./server.js');
  assert.equal(rewriteLinks('[[Old|x]] [[30 P/Old#h]] ![[old]] [[Older]]', '30 P/Old.md', '30 P/New.md'), '[[New|x]] [[30 P/New#h]] ![[New]] [[Older]]');
});

test('rename, save conflict and capture over HTTP, on a throwaway notes folder', async () => {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-w-'));
  w(path.join(v, '30 Projects/a.md'), 'see [[b|B]]'); w(path.join(v, '30 Projects/b.md'), 'hi');
  process.env.BRAIN_VAULT = v;
  const mod = await import('./server.js?w=' + Date.now()); // fresh module so VAULT points at the temp folder
  const srv = http.createServer(mod.handler).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const port = srv.address().port;
  const send = (p, body) => new Promise(r => {
    const q = http.request({ port, path: p, method: 'POST', headers: { host: 'localhost', origin: `http://localhost:${port}`, 'content-type': 'application/json' } }, res => {
      let s = ''; res.on('data', c => s += c); res.on('end', () => r([res.statusCode, JSON.parse(s)])); });
    q.end(JSON.stringify(body));
  });
  let [code, j] = await send('/api/note-rename', { rel: '30 Projects/b.md', to: '30 Projects/c.md' });
  assert.equal(code, 200); assert.equal(j.fixed, 1);
  assert.equal(fs.readFileSync(path.join(v, '30 Projects/a.md'), 'utf8'), 'see [[c|B]]');
  assert.equal((await send('/api/note-rename', { rel: '30 Projects/a.md', to: '30 Projects/c.md' }))[0], 409); // never overwrite
  const old = fs.statSync(path.join(v, '30 Projects/c.md')).mtimeMs - 5000;
  assert.equal((await send('/api/note-save', { rel: '30 Projects/c.md', text: 'x', mtime: old }))[0], 409); // changed since opened
  assert.equal(fs.readFileSync(path.join(v, '30 Projects/c.md'), 'utf8'), 'hi');
  assert.equal((await send('/api/note-save', { rel: '30 Projects/c.md', text: 'x', mtime: old, force: true }))[0], 200);
  [code, j] = await send('/api/capture', { text: 'a thought\nwith a break' });
  assert.equal(code, 200);
  assert.match(fs.readFileSync(path.join(v, j.id.slice(2)), 'utf8'), /- \d\d:\d\d a thought with a break\n$/);
  assert.equal((await send('/api/clip', { url: 'http://127.0.0.1/x' }))[0], 400); // no local addresses
  w(path.join(v, '40 Personal/Reminders from Claude.md'), '# R\n- [ ] 2026-11-11 · do it\n- [ ] other\n');
  assert.equal((await send('/api/reminder-done', { raw: '- [ ] 2026-11-11 · do it' }))[0], 200);
  assert.equal(fs.readFileSync(path.join(v, '40 Personal/Reminders from Claude.md'), 'utf8'), '# R\n- [x] 2026-11-11 · do it\n- [ ] other\n');
  assert.equal((await send('/api/reminder-done', { raw: '- [ ] 2026-11-11 · do it' }))[0], 404); // already ticked
  srv.close(); delete process.env.BRAIN_VAULT;
});

test('mycelium galaxy: one hub per group round the main file, every note near its hub', async () => {
  const { layoutWeb, slug } = await import('./public/galaxies/mycelium.js');
  const notes = Array.from({ length: 60 }, (_, i) => ({ id: 'n' + i, cluster: ['Claude Memory', 'Projects', 'Home'][i % 3] }));
  const { hubs, pos } = layoutWeb(notes);
  assert.equal(hubs.length, 3);
  assert.ok(hubs[0].name === 'Home' && hubs[0].x === 0 && hubs[0].y === 0); // the main file's group sits in the middle
  assert.ok(hubs[1].r > 0 && hubs[1].r <= hubs[2].r); // bigger groups rest nearer the main file
  pos.forEach((p, i) => { assert.ok(Number.isFinite(p.x + p.y)); assert.equal(p.h.name, notes[i].cluster); assert.ok(Math.hypot(p.x - p.h.x, p.y - p.h.y) < p.h.spread * 1.6); });
  assert.equal(slug('Claude Memory'), 'claude-memory');
});

test('history replay dates: oldest git add wins, and born is never after the last edit', async () => {
  const { parseGitAdds, buildIndex } = await import('./server.js');
  const m = parseGitAdds('@200\na.md\n\n@100\na.md\nb c.md\n');
  assert.equal(m.get('a.md'), 100000); assert.equal(m.get('b c.md'), 100000);
  for (const n of buildIndex(vault, projects, path.join(tmp, 'none')).notes) assert.ok(n.born <= n.mtime && n.born > 0);
});

test('new notes get a created date once, inside existing frontmatter or a new one', async () => {
  const { withCreated } = await import('./server.js');
  assert.equal(withCreated('# Hi\n', '2026-11-29'), '---\ncreated: 2026-11-29\n---\n# Hi\n');
  assert.equal(withCreated('---\ntype: idea\n---\nx', '2026-11-29'), '---\ncreated: 2026-11-29\ntype: idea\n---\nx');
  assert.equal(withCreated('---\ncreated: 2026-01-01\n---\nx', '2026-11-29'), '---\ncreated: 2026-01-01\n---\nx');
  assert.equal(withCreated('no fm\ncreated: later in body', '2026-11-29').startsWith('---\ncreated: 2026-11-29'), true);
});

test('reminders are read live: only unticked lines, links flattened, raw kept for ticking', async () => {
  const { liveReminders } = await import('./server.js');
  const r = liveReminders('# R\n- [x] 2026-11-01 · old\n- [ ] 2026-11-11 · Install it ([[project-museum|Museum]])\n  - [ ] plain one\n');
  assert.deepEqual(r.map(x => [x.date, x.text]), [['2026-11-11', 'Install it'], [null, 'plain one']]);
  assert.equal(r[1].raw, '- [ ] plain one');
});

test('SIS grade rows match Brain class names by their first word', async () => {
  const { icMatch } = await import('./server.js');
  const rows = [{ cls: 'Alpha Studies and Methods' }, { cls: 'BETA LAB' }, { cls: 'Gamma 3 Honors' }, { cls: 'Delta Principles' }];
  assert.deepEqual(['Alpha', 'Beta Lab', 'Gamma 3 Honors', 'Delta Principles', 'Spanish'].map(c => icMatch(rows, c)?.cls),
    ['Alpha Studies and Methods', 'BETA LAB', 'Gamma 3 Honors', 'Delta Principles', undefined]);
});

test('SIS grades from the extension are checked before Brain keeps them', async () => {
  const { icGrades } = await import('./server.js');
  const ok = icGrades({ term: 'Q2', termDates: '2026-11-02 to 2027-01-25', classes: [{ cls: 'Gamma 3 Honors', term: '96', final: 95 }, { cls: 'Block', term: null, final: null }] });
  assert.deepEqual(ok.classes, [{ cls: 'Gamma 3 Honors', term: 96, final: 95 }, { cls: 'Block', term: null, final: null }]);
  for (const bad of [null, { term: 'Q2' }, { term: 'Q2', classes: [{ cls: '', term: 1 }] }, { term: 'Q2', classes: [{ cls: 'x', term: 'abc' }] }, { term: 'Q2', classes: [{ cls: 'x', term: 999 }] }]) assert.equal(icGrades(bad), null);
});

import { parseIcs, icsTasks } from './server.js';
test('calendar feed: Classroom due dates are read, class meetings and long events are skipped', () => {
  const ics = [
    'BEGIN:VCALENDAR', 'X-WR-CALNAME:Classroom', 'BEGIN:VEVENT', 'UID:a1', 'SUMMARY:Ch 5 reading questions', 'DTSTART;TZID=America/New_York:20261210T235900', 'DTEND;TZID=America/New_York:20261210T235900',
    'DESCRIPTION:AP Gov\\nhttps://classroom.google.com/c/123', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a2', 'SUMMARY:Unit test', 'DTSTART;VALUE=DATE:20261212', 'DTEND;VALUE=DATE:20261213', 'DESCRIPTION:Math 2', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a3', 'SUMMARY:Gov class', 'DTSTART:20261207T135500Z', 'DTEND:20261207T152500Z', 'RRULE:FREQ=DAILY', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a4', 'SUMMARY:Field trip', 'DTSTART:20261208T130000Z', 'DTEND:20261208T230000Z', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a5', 'SUMMARY:Old thing', 'DTSTART;VALUE=DATE:20250101', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const classes = [{ name: 'AP US Government & Politics', match: 'gov|politic' }, { name: 'Math 2 Honors', match: 'math' }];
  const t = icsTasks(parseIcs(ics), classes, Date.parse('2026-12-05T12:00:00Z'));
  assert.deepEqual(t.map(x => x.title), ['Ch 5 reading questions', 'Unit test']);
  assert.equal(t[0].cls, 'AP US Government & Politics'); assert.equal(t[0].due, '2026-12-10'); assert.match(t[0].link, /classroom\.google\.com/);
  assert.equal(t[1].kind, 'test'); assert.equal(t[1].due, '2026-12-12'); assert.equal(t[1].cls, 'Math 2 Honors');
});

import { parseTaskList, parseDay } from './server.js';
test('paste a list: lines with class, title and date in any order become assignments', () => {
  const classes = [{ name: 'AP US Government & Politics', match: 'gov|politic' }, { name: 'Math 2 Honors', match: 'math' }, { name: 'Latin 2', match: 'latin' }];
  const today = new Date(2026, 11, 5);
  assert.equal(parseDay('Dec 10', today), '2026-12-10'); assert.equal(parseDay('12/12', today), '2026-12-12'); assert.equal(parseDay('Jan 8', today), '2027-01-08');
  assert.equal(parseDay('2026-12-11', today), '2026-12-11'); assert.equal(parseDay('Friday, Dec 11', today), '2026-12-11'); assert.equal(parseDay('banana', today), ''); assert.equal(parseDay('Sep 14', today), '2026-09-14'); assert.equal(parseDay('Aug 28', today), '2026-08-28'); assert.equal(parseDay('Nov 4', today), '2026-11-04');
  const r = parseTaskList('Gov | Chapter 5 reading questions | Dec 10\n12/12 | Math | Unit 4 test\n\nLatin\tVocab quiz\t2026-12-11\nJust a title', classes, today);
  assert.deepEqual(r.map(x => [x.title, x.cls, x.due, x.kind]), [
    ['Chapter 5 reading questions', 'AP US Government & Politics', '2026-12-10', 'assignment'], ['Unit 4 test', 'Math 2 Honors', '2026-12-12', 'test'],
    ['Vocab quiz', 'Latin 2', '2026-12-11', 'quiz'], ['Just a title', '', '', 'assignment']]);
});
