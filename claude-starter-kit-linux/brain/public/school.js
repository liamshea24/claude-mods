// School tab: a clone of the old Assistant (Today, Checklist, Grades, Study), without its Dashboard tab.
// Logic (class times, bells, deadlines, "Do it" plans, date groups, practice quiz) is ported from
// the old assistant page so it behaves the same. Data comes from the synced cloud database.

import { gauge } from './gauge.js';
const m = (h, mi) => h * 60 + mi;
// EDIT THESE for your own classes and bell schedule (times are m(hour24, minute)). One entry per class; `match`
// decides which tasks and grades belong to it. scripts/fill-placeholders.sh fills CLASS_NAME from my-info.env.
const CLASS_NAME = '{{CLASS}}';
let CLASSES = [
  { key: 'c1', name: CLASS_NAME, short: CLASS_NAME.split(' ')[0], start: m(9, 0), end: m(10, 0), color: 'var(--c-class1)',
    match: new RegExp(CLASS_NAME.split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
];
let FREE = [{ name: 'Lunch', start: m(12, 0), end: m(12, 45) }];
let BELLS = [
  { n: CLASSES[0].short, s: m(9, 0), e: m(10, 0), c: 'var(--c-class1)' }, { n: 'Lunch', s: m(12, 0), e: m(12, 45), free: 1 },
];
let SLOTS = [
  { k: 'before', label: 'Before school', time: 'until 9:00 AM', s: 0, e: m(9, 0) },
  { k: 'c1', label: CLASSES[0].short, time: '9:00-10:00', s: m(9, 0), e: m(10, 0) },
  { k: 'lunch', label: 'Lunch', time: '12:00-12:45', s: m(12, 0), e: m(12, 45), free: 'Free: good for a quick review or a small task.' },
  { k: 'after', label: 'After school', time: '3:30-8:30 PM', s: m(10, 0), e: m(20, 30) },
  { k: 'night', label: 'Tonight', time: 'after 8:30 PM', s: m(20, 30), e: m(24, 0) },
];
// Your real classes and bell times live in data/local/classes.json (private to this computer; Brain serves it at /api/classes):
// { "classes": [{ "name": "AP Gov", "short": "Gov", "match": "gov|politic", "start": "08:55", "end": "10:25" }, ...],
//   "free": [{ "name": "Lunch", "start": "12:00", "end": "12:45" }], "dayEnd": "16:00" }
// Classes are listed in the order they meet. With no file, the single sample class above is used.
export function configureSchool(cfg) {
  if (!cfg?.classes?.length) return;
  const tm = t => { const x = /^(\d{1,2}):(\d{2})/.exec(t || ''); return x ? (+x[1]) * 60 + (+x[2]) : null; };
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  CLASSES = cfg.classes.map((c, i) => { const short = c.short || String(c.name).split(' ')[0]; return { key: 'c' + (i + 1), name: c.name, short, start: tm(c.start) ?? m(9, 0), end: tm(c.end) ?? m(10, 0), color: `var(--c-class${i % 4 + 1})`, match: new RegExp(c.match || esc(short), 'i') }; });
  FREE = (cfg.free || []).map(f => ({ name: f.name, start: tm(f.start), end: tm(f.end) })).filter(f => f.start != null && f.end != null);
  const dayEnd = tm(cfg.dayEnd) ?? CLASSES[CLASSES.length - 1].end;
  const blocks = [...CLASSES.map(c => ({ k: c.key, label: c.short, s: c.start, e: c.end, color: c.color })), ...FREE.map((f, i) => ({ k: 'f' + i, label: f.name, s: f.start, e: f.end, free: 1 }))].sort((a, b) => a.s - b.s);
  BELLS = blocks.map(b => ({ n: b.label, s: b.s, e: b.e, c: b.color, free: b.free }));
  SLOTS = [{ k: 'before', label: 'Before school', time: 'until ' + clock(blocks[0].s), s: 0, e: blocks[0].s },
    ...blocks.map(b => ({ k: b.k, label: b.label, time: `${clock(b.s).replace(/ (AM|PM)/, '')}–${clock(b.e)}`, s: b.s, e: b.e, ...(b.free ? { free: 'Free: good for a quick review or a small task.' } : {}) })),
    { k: 'after', label: 'After school', time: `${clock(dayEnd)}–8:30 PM`, s: blocks[blocks.length - 1].e, e: m(20, 30) },
    { k: 'night', label: 'Tonight', time: 'after 8:30 PM', s: m(20, 30), e: m(24, 0) }];
}
const DATE_GROUPS = [['overdue', 'Overdue'], ['today', 'Due today'], ['tomorrow', 'Due tomorrow'], ['week', 'Next 7 days'], ['later', 'Later or no date'], ['done', 'Finished']];

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const daysUntil = s => Math.round((new Date(s + 'T12:00:00') - new Date(todayStr() + 'T12:00:00')) / 864e5);
const dow = s => new Date(s + 'T12:00:00').getDay();
const fmt = s => s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
const dayName = s => new Date(s + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' });
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const clock = mins => { let h = Math.floor(mins / 60) % 24; const mi = mins % 60, ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(mi)} ${ap}`; };
const inDays = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
const toMin = s => { const mt = /^(\d{1,2}):(\d{2})/.exec(s || ''); return mt ? (+mt[1]) * 60 + (+mt[2]) : null; };
const classOf = t => CLASSES.find(c => c.match.test(t.cls || ''));
const colorOf = t => classOf(t)?.color || 'var(--c-other)';
const isTest = t => ['test', 'quiz', 'checkpoint'].includes(t.kind);
function deadline(t) {
  const c = classOf(t), w = (t.dueWhen || '').toLowerCase();
  if (t.dueTime) { const mt = /(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(t.dueTime); if (mt) { let h = +mt[1]; if (mt[3]) { if (/pm/i.test(mt[3]) && h < 12) h += 12; if (/am/i.test(mt[3]) && h === 12) h = 0; } return h * 60 + (+mt[2]); } }
  if (w === 'night') return m(23, 59);
  if (c && w === 'start') return c.start;
  if (c && (w === 'end' || !w)) return c.end;
  return m(23, 59);
}
function plan(t) {
  if (!t.due || t.done) return null;
  const c = classOf(t), dl = deadline(t), w = (t.dueWhen || '').toLowerCase();
  const isNight = w === 'night' || (t.dueTime && dl >= m(16, 0));
  const eve = [addDays(t.due, -1), todayStr()].sort()[1]; // the night before, never a night already gone
  if (t.due === todayStr()) return (isTest(t) ? 'Today: a last review before ' : 'Finish before ') + (c && !isNight ? c.short + ' at ' + clock(isTest(t) ? c.start : dl) : clock(dl));
  if (isTest(t)) return (eve === todayStr() ? 'Study tonight' : 'Study ' + dayName(eve) + ' night') + (c ? ` · it's in ${c.short} ${clock(c.start)} ${dayName(t.due)}` : '');
  if (isNight) return `After school ${dayName(t.due)} (due ${clock(dl)})`;
  const slots = FREE.filter(f => f.end <= dl).map(f => `${f.name} ${clock(f.start)}–${clock(f.end)}`);
  if (c && w === 'end') slots.push(`in ${c.short} before ${clock(c.end)}`);
  if (!slots.length) return `Finish ${eve === todayStr() ? 'tonight' : dayName(eve) + ' night'} · due ${clock(dl)} ${dayName(t.due)}`;
  return `Finish ${dayName(t.due)} during ${slots.join(' or ')}, or the night before`;
}
function isLate(t) { if (t.done || !t.due) return false; const d = todayStr(); return t.due < d || (t.due === d && nowMin() > deadline(t)); }
function bucket(t) {
  if (t.done) return 'done'; if (!t.due) return 'later';
  const d = todayStr();
  if (isLate(t)) return 'overdue'; if (t.due === d) return 'today'; if (t.due === addDays(d, 1)) return 'tomorrow';
  return t.due <= addDays(d, 7) ? 'week' : 'later';
}
const sortTasks = arr => arr.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || deadline(a) - deadline(b) || (a.title || '').localeCompare(b.title || ''));
const QRE = /^(\d+)\s+\[([^\]]+)\]\s+([\s\S]*?)\s+→\s+([\s\S]*)$/;
const parseQs = doc => String(doc.questions || '').split('\n').map(l => QRE.exec(l.trim())).filter(Boolean).map(x => ({ n: +x[1], topic: x[2], q: x[3], a: x[4] }));
const loadQ = id => { try { return JSON.parse(localStorage.getItem('quiz:' + id) || '{}'); } catch { return {}; } };
const saveQ = (id, o) => { try { localStorage.setItem('quiz:' + id, JSON.stringify(o)); } catch {} };
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('school.' + k); localStorage.setItem('school.' + k, v); } catch {} return null; };

// ---------------------------------------------------------------------------------------------
// Countdowns that aren't school (license, birthday) live on Home, not in the School tab.
export const isPersonalCountdown = i => /licen[cs]e|birthday|permit|driv/i.test(i.label || '');
const countdownCards = (items, esc) => `<div class="counts">${items.map(i => { const n = daysUntil(i.date); return `<div class="card count${n <= 3 ? ' soon' : ''}"><div class="num">${n}<small>${n === 1 ? 'day' : 'days'}</small></div><div class="lb">${esc(i.label)}</div><div class="sm">${n <= 3 ? '▲ soon · ' : ''}${fmt(i.date)}${i.note ? ' · ' + esc(i.note) : ''}</div></div>`; }).join('')}</div>`;

export const personalCountdowns = (sch, esc) => { const items = (sch.countdowns?.items || []).filter(i => i.date && daysUntil(i.date) >= 0 && isPersonalCountdown(i)).sort((a, b) => a.date.localeCompare(b.date)); return items.length ? countdownCards(items, esc) : ''; };

export function renderSchool(main, ctx) {
  const { SCH, esc, inline, post } = ctx;
  const tasks = SCH.tasks || [], kb = SCH.docs || [], brief = SCH.brief, grades = SCH.grades, status = SCH.status, tips = SCH.tips, overview = SCH.overview;
  const st = { tab: pref('tab') || 'today', filter: pref('filter') || 'all', view: pref('view') || 'date', showDone: false, schedDay: null, quiz: null };
  const link = (u, txt) => /^https?:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(txt)}</a>` : '';
  const sec = (title, n, body) => `<section class="s-sec"><h2>${esc(title)}${n != null ? ` <span class="n">${n}</span>` : ''}</h2>${body}</section>`;
  const isNoSchool = d => [0, 6].includes(dow(d)) || (brief?.noSchool || []).includes(d);
  const nextSchoolDay = d => { let x = addDays(d, 1), n = 0; while (isNoSchool(x) && n < 30) { x = addDays(x, 1); n++; } return x; };
  const schoolDays = () => { const out = []; let d = todayStr(), n = 0; while (out.length < 5 && n < 40) { if (!isNoSchool(d)) out.push(d); d = addDays(d, 1); n++; } return out; };

  function row(t, showCls) {
    const late = isLate(t), p = t.doBy || plan(t), w = (t.dueWhen || '').toLowerCase();
    const rel = t.due ? (t.dueTime || (w === 'start' ? 'start of class' : w === 'night' ? '11:59 PM' : classOf(t) ? 'end of class' : '')) : '';
    return `<div class="s-row${t.done ? ' done' : ''}${late ? ' late' : ''}" style="--cc:${colorOf(t)}">
      <input type="checkbox" data-task="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} done">
      <div class="body"><div class="t">${esc(t.title)}</div><div class="meta">
        ${(st.view === 'date' || showCls) && t.cls ? `<span class="dot" style="background:${colorOf(t)}"></span>${esc(classOf(t)?.short || t.cls)}` : ''}
        ${t.kind ? `<span class="pill ${t.kind === 'test' ? 'gold' : ''}">${esc(t.kind === 'test' ? 'Test' : t.kind)}</span>` : ''}
        ${t.missing && !t.done ? '<span class="pill bad">Missing</span>' : ''}
        ${t.points != null && t.points !== '' ? `<span>${esc(t.points)} pts</span>` : ''}${t.source ? `<span>${esc(t.source)}</span>` : ''}
        ${t.manual ? `<button type="button" class="linkish" data-rm="${esc(t.id)}">Remove</button>` : ''}${link(t.link, 'Open')}${t.studyPage ? link(t.studyPage, 'Study page') : ''}</div>
        ${p && !t.done ? `<div class="plan"><b>${late ? 'Late' : 'Do it'}</b> <span>${esc(late ? `Was due ${fmt(t.due)} ${clock(deadline(t))}` : p)}</span></div>` : ''}
        ${t.notes ? `<details class="gnote"><summary>Notes</summary>${inline(t.notes, {})}</details>` : ''}</div>
      <div class="due"><span>${esc(fmt(t.due))}</span>${rel ? `<span class="rel">${esc(rel)}</span>` : ''}</div></div>`;
  }
  const plainRow = (title, meta, cls) => `<div class="s-row" style="--cc:${cls ? colorOf({ cls }) : 'var(--gold)'}"><span class="pip"><span class="dot" style="background:var(--cc)"></span></span><div class="body"><div class="t">${esc(title)}</div>${meta ? `<div class="meta">${esc(meta)}</div>` : ''}</div><span></span></div>`;

  const dial = (v, max) => gauge(v, max);
  function header() {
    const open = tasks.filter(t => !t.done), over = open.filter(isLate).length;
    const due3 = open.filter(t => t.due && t.due >= todayStr() && t.due <= addDays(todayStr(), 2)).length;
    const nt = sortTasks(open.filter(t => isTest(t) && t.due && t.due >= todayStr()))[0];
    const stamps = [overview?.updated, grades?.updated, brief?.updated].filter(Boolean).sort(), last = stamps[stamps.length - 1];
    return `<div class="metrics s-stats">
      <div class="metric"><span>To do</span>${dial(open.length, 15)}<b>${open.length}</b></div>
      ${over ? `<div class="metric crit"><span>Overdue</span>${dial(over, 5)}<b style="color:var(--crit)">${over}</b></div>` : ''}
      <div class="metric ${due3 ? 'warn' : 'ok'}"><span>Due in 3 days</span>${dial(due3, 6)}<b>${due3}</b></div>
      ${nt ? `<div class="metric"><span>${daysUntil(nt.due) === 0 ? 'Test today' : `Days to ${esc(nt.title)}`}</span><b>${daysUntil(nt.due) === 0 ? 'Today' : daysUntil(nt.due)}</b></div>` : ''}
    </div>${SCH.live?.connected && !SCH.live.error ? `<p class="fresh">● Live from Canvas, checked ${new Date(SCH.live.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · Canvas status and grades come straight from Canvas</p>` : SCH.live?.error ? `<p class="fresh stale">${esc(SCH.live.error)}</p>` : '<p class="fresh">Canvas is not connected yet. In the brain folder, run bin/connect-canvas to connect it, or add assignments by hand below.</p>'}${last ? `<p class="fresh${-daysUntil(last) >= 3 ? ' stale' : ''}">Class data updated ${fmt(last)}${-daysUntil(last) >= 3 ? ` · ${-daysUntil(last)} days ago, ask Claude to "sync Brain"` : ''}</p>` : ''}`;
  }

  const addForm = () => `<details class="s-add"><summary>Add an assignment</summary>
    <form id="sadd" class="s-addform"><input name="title" required maxlength="160" placeholder="What is it? e.g. Chapter 6 reading response" aria-label="Assignment name">
      <select name="cls" aria-label="Class">${CLASSES.map(c => `<option value="${esc(c.name)}">${esc(c.short)}</option>`).join('')}<option value="">Other</option></select>
      <input name="due" type="date" value="${addDays(todayStr(), 1)}" aria-label="Due date">
      <select name="kind" aria-label="Type"><option value="assignment">Assignment</option><option value="quiz">Quiz</option><option value="test">Test</option></select>
      <button class="btn primary" type="submit">Add</button></form></details>
    <details class="s-add"><summary>Paste a list of assignments</summary>
    <form id="simp" class="s-addform"><textarea name="text" rows="6" required placeholder="One per line, in any order, split by |&#10;Gov | Chapter 5 reading questions | Dec 10&#10;Math | Unit 4 test | 12/12&#10;Latin | Vocab quiz | 2026-12-11" aria-label="Assignments, one per line" style="flex:1 1 100%"></textarea>
      <label style="flex:1 1 100%;font-size:14px"><input type="checkbox" name="donePast"> Mark anything already past its due date as done</label>
      <button class="btn primary" type="submit">Add them all</button></form></details>`;
  function today() {
    const d0 = todayStr(), nm = nowMin(), open = tasks.filter(t => !t.done);
    let h = addForm();
    if (!isNoSchool(d0)) h += `<div class="bells" aria-label="Bell schedule">${BELLS.map(b => `<div class="bell${b.free ? ' free' : ''}${nm >= b.s && nm < b.e ? ' now' : ''}" style="${b.c ? `--cc:${b.c}` : ''}"><b>${b.n}</b><span>${clock(b.s).replace(/ (AM|PM)/, '')}–${clock(b.e)}</span></div>`).join('')}</div>`;
    const items = (SCH.countdowns?.items || []).filter(i => i.date && daysUntil(i.date) >= 0 && !isPersonalCountdown(i)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10);
    if (items.length) h += sec('Countdowns', null, countdownCards(items, esc));
    const overdue = sortTasks(open.filter(isLate));
    if (overdue.length) h += sec('Overdue', overdue.length, `<div class="s-list">${overdue.map(t => row(t, true)).join('')}</div>`);
    const days = schoolDays(); if (!st.schedDay || !days.includes(st.schedDay)) st.schedDay = days[0];
    const D = st.schedDay, nxt = nextSchoolDay(D);
    const slots = Object.fromEntries(SLOTS.map(s => [s.k, { tasks: [], blocks: [], prep: [] }]));
    const slotOf = t => {
      const c = classOf(t), w = (t.dueWhen || '').toLowerCase(), dl = deadline(t);
      if (isTest(t) && c) return c.key;
      if (w === 'start' && c) return SLOTS[Math.max(0, SLOTS.findIndex(x => x.k === c.key) - 1)].k; // the slot just before that class starts
      if (w === 'end' && c) return c.key;
      if (t.dueTime && dl < m(16, 0)) return SLOTS.find(s => dl > s.s && dl <= s.e)?.k || 'after';
      return 'after';
    };
    open.filter(t => t.due === D && !isLate(t)).forEach(t => slots[slotOf(t)].tasks.push(t));
    open.filter(t => t.due === nxt && (isTest(t) || (t.dueWhen || '').toLowerCase() === 'start')).forEach(t => slots.night.prep.push(t));
    (brief?.blocks || []).filter(b => b.date === D).forEach(b => { const s0 = toMin(b.start), sl = SLOTS.find(s => s0 != null && s0 >= s.s && s0 < s.e) || SLOTS[SLOTS.length - 2]; slots[sl.k].blocks.push(b); });
    const cl = Object.fromEntries(CLASSES.map(c => [c.key, c]));
    const dayBar = `<div class="chips" role="group" aria-label="Pick a school day">${days.map(d => `<button data-day="${d}" aria-pressed="${d === D}">${d === d0 ? 'Today' : fmt(d)}</button>`).join('')}</div>`;
    const said = String(brief?.headline || '').match(/^\w{3} (\d{1,2})\/(\d{1,2})/), saidOn = said ? `${d0.slice(0, 4)}-${said[1].padStart(2, '0')}-${said[2].padStart(2, '0')}` : brief?.date; // trust the date the headline was written for
    const head = brief?.headline && saidOn && saidOn >= addDays(d0, -1) ? `<div class="note"><p>${inline(brief.headline, {})}</p></div>` : '';
    const tl = SLOTS.map(sl => {
      const g = slots[sl.k], has = g.tasks.length || g.blocks.length || g.prep.length;
      if (!has && !cl[sl.k] && !sl.free) return '';
      const its = [...sortTasks(g.tasks).map(t => row(t, true)),
        ...g.blocks.sort((a, b) => (toMin(a.start) || 0) - (toMin(b.start) || 0)).map(b => plainRow(b.title, `${toMin(b.start) != null ? clock(toMin(b.start)) : ''}${toMin(b.end) != null ? '–' + clock(toMin(b.end)) : ''} · on your calendar`, b.cls)),
        ...g.prep.map(t => plainRow((isTest(t) ? 'Study tonight: ' : 'Finish tonight: ') + t.title, `Due ${dayName(nxt)} · ${classOf(t)?.short || t.cls}`, t.cls))].join('')
        || `<div class="free">${esc(sl.free || 'Nothing due in this class.')}</div>`;
      return `<div class="slot${D === d0 && nm >= sl.s && nm < sl.e ? ' cur' : ''}" style="${cl[sl.k] ? `--cc:${cl[sl.k].color}` : ''}"><div class="when"><b>${cl[sl.k] ? `<span class="dot" style="background:${cl[sl.k].color}"></span>` : ''}${sl.label}</b><span>${sl.time}</span></div><div class="items">${its}</div></div>`;
    }).join('');
    h += sec(D === d0 ? 'Your day' : 'Plan for ' + new Date(D + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }), null, dayBar + head + `<div class="s-list">${tl}</div>`);
    const miss = open.filter(t => t.missing);
    if (miss.length) h += sec('Marked missing', miss.length, `<div class="s-list">${miss.map(t => row(t, true)).join('')}</div>`);
    h += sec('By class', null, `<div class="grid2">${CLASSES.map(c => {
      const b = (brief?.classes || []).find(x => c.match.test(x.cls || '')), g = (grades?.classes || []).find(x => c.match.test(x.cls || '')), mine = open.filter(t => c.match.test(t.cls || ''));
      return `<div class="card s-card" style="--cc:${c.color}"><h3><span class="dot"></span>${esc(c.name)}</h3>
        <div class="meta">${clock(c.start)}–${clock(c.end)} · ${mine.filter(t => t.due === D).length} due ${D === d0 ? 'today' : 'that day'} · ${mine.filter(t => t.due === nxt).length} due ${dayName(nxt)}${g?.pct != null ? ` · <b>${g.pct}%</b>` : ''}</div>
        ${b ? `${b.covered ? `<div class="gnote">Last class: ${inline(b.covered, {})}</div>` : ''}${(b.newItems || []).map(x => `<div class="gnote">New: ${inline(x, {})}</div>`).join('')}${b.focus?.length ? `<div class="gnote">Focus: ${esc(b.focus.join(', '))}</div>` : ''}` : '<div class="gnote">Class notes appear after the next morning sync.</div>'}</div>`;
    }).join('')}</div>`);
    const notes = [];
    if (overview?.thisWeek) notes.push(['This week', overview.thisWeek]);
    if (overview?.comingUp) notes.push(['Coming up', overview.comingUp]);
    const sw = Array.isArray(brief?.schoolWide) ? brief.schoolWide.join('\n') : brief?.schoolWide;
    if (sw) notes.push(['School-wide', sw]);
    h += notes.map(([t, txt]) => sec(t, null, `<div class="note">${String(txt).split('\n').filter(Boolean).map(x => `<p>${inline(x, {})}</p>`).join('')}</div>`)).join('');
    if (brief?.updated) h += `<p class="fresh">Class notes saved ${fmt(brief.updated)}</p>`;
    return h;
  }

  function checklist() {
    const extra = [...new Set(tasks.map(t => t.cls).filter(c => c && !CLASSES.some(k => k.match.test(c))))].sort();
    const list = [...CLASSES.map(c => ({ name: c.name, short: c.short, color: c.color, c })), ...extra.map(x => ({ name: x, short: x, color: 'var(--c-other)' }))];
    const inF = t => st.filter === 'all' || (classOf(t) ? classOf(t).name === st.filter : t.cls === st.filter);
    const vis = tasks.filter(inF);
    let h = `<div class="chips" role="group" aria-label="Filter by class">${[{ name: 'all', short: 'All' }, ...list].map(o => `<button data-filter="${esc(o.name)}" aria-pressed="${st.filter === o.name}">${o.color ? `<span class="dot" style="background:${o.color}"></span>` : ''}${esc(o.short)}</button>`).join('')}</div>
      <div class="chips" role="group" aria-label="View"><button data-view="date" aria-pressed="${st.view === 'date'}">By date</button><button data-view="class" aria-pressed="${st.view === 'class'}">By class</button><button id="sdone" aria-pressed="${st.showDone}">Show finished</button></div>`;
    if (!tasks.length) return h + '<p class="muted">Nothing here yet. The morning sync adds assignments, labs and tests.</p>';
    if (st.view === 'class') {
      return h + list.filter(o => st.filter === 'all' || o.name === st.filter).map(o => {
        const items = sortTasks(vis.filter(t => (o.c ? o.c.match.test(t.cls || '') : t.cls === o.name) && (st.showDone || !t.done)));
        return `<section class="s-sec"><h2><span class="dot" style="background:${o.color}"></span>${esc(o.name)} <span class="n">${o.c ? `${clock(o.c.start)}–${clock(o.c.end)} · ` : ''}${items.filter(t => !t.done).length} to do</span></h2><div class="s-list">${items.map(t => row(t)).join('') || '<div class="free">Nothing due right now.</div>'}</div></section>`;
      }).join('');
    }
    return h + DATE_GROUPS.map(([k, label]) => {
      if (k === 'done' && !st.showDone) return '';
      const items = sortTasks(vis.filter(t => bucket(t) === k));
      return items.length ? sec(label, items.length, `<div class="s-list">${items.map(t => row(t)).join('')}</div>`) : '';
    }).join('') + '<p class="muted" style="font-size:12.5px">Ticks save in Brain right away and reach the assistant at the next sync.</p>';
  }

  function gradesTab() {
    if (!grades?.classes) return '<p class="muted">Grades appear here after the next Friday grades check.</p>';
    const goal = Number(grades.goalPct) || 90, gs = SCH.lastGradesCheck;
    return `<div class="note"><p>Infinite Campus, as of ${fmt(grades.asOf || grades.updated)}.  The light mark on each bar is the A line (${goal}%).</p>
      ${gs && gs.lastAttemptOk === false ? `<p style="color:var(--warn)">▲ The last grades check couldn't sign in, so these may be out of date. Sign in to Infinite Campus through NCEdCloud in Chrome.</p>` : ''}</div>
      <div class="grid2">${grades.classes.map(c => { const cl = CLASSES.find(k => k.match.test(c.cls || '')); return `<div class="card s-card" style="--cc:${cl ? cl.color : 'var(--c-other)'}">
        <div class="ghead"><h3><span class="dot"></span>${esc(c.cls)}</h3><span class="num gpct${c.pct != null && c.pct < goal + 3 ? ' low' : ''}">${c.pct != null ? c.pct + '%' : '–'}${c.letter ? ' ' + esc(c.letter) : ''}</span></div>
        ${c.pct != null ? `<div class="gbar"><i style="width:${Math.max(0, Math.min(100, c.pct))}%"></i><u style="left:${goal}%"></u></div><div class="gscale"><span>0%</span><span>A line ${goal}%</span><span>100%</span></div>` : ''}
        ${c.canvasPct != null ? `<div class="meta">Canvas right now: <b>${Number(c.canvasPct).toFixed(1)}%</b>${c.canvasLetter ? ' ' + esc(c.canvasLetter) : ''}</div>` : ''}${c.icTerm != null ? `<div class="meta">SIS ${esc(c.icLabel || '')} term: <b>${c.icTerm}</b>${c.icFinal != null && c.icFinal !== c.icTerm ? ` · final ${c.icFinal}` : ''} <span class="faint">(checked ${esc(new Date(c.icAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))})</span></div>` : ''}${c.watch ? `<div class="meta">${esc(c.watch)}</div>` : ''}${c.note ? `<div class="gnote">${inline(c.note, {})}</div>` : ''}</div>`; }).join('')}</div>`;
  }

  function study() {
    if (st.quiz) return quiz();
    const d0 = todayStr(), tests = sortTasks(tasks.filter(t => isTest(t) && !t.done && t.due && t.due >= d0));
    let h = sec('Coming tests, quizzes and checkpoints', tests.length, tests.length ? `<div class="grid2">${tests.map(t => {
      const n = daysUntil(t.due), rev = kb.find(d => d.type === 'test' && d.cls === t.cls && d.date === t.due);
      const prac = kb.find(d => d.type === 'practice' && d.test === t.id), guide = kb.find(d => d.type === 'studyguide' && d.test === t.id), qs = prac ? parseQs(prac) : [];
      return `<div class="card s-card" style="--cc:${colorOf(t)}"><div class="ghead"><h3><span class="dot"></span>${esc(t.title)}</h3><span class="num gpct${n <= 3 ? ' low' : ''}" title="${inDays(n)}">${n}</span></div>
        <div class="meta">${esc(classOf(t)?.short || t.cls)} · ${fmt(t.due)} · ${inDays(n)}</div>
        ${rev?.topics && typeof rev.topics === 'string' ? `<div class="gnote">Covers: ${inline(rev.topics, {})}</div>` : ''}${rev?.format ? `<div class="gnote">Format: ${inline(rev.format, {})}</div>` : ''}
        ${guide ? `<div class="meta"><span class="pill gold">Study guide${guide.built ? ' · ' + fmt(guide.built) : ''}${guide.partial ? ' · partial' : ''}</span> ${link(guide.url, 'Open')} <button class="linkish" data-doc="${esc(guide.id)}">Details</button></div>` : !prac ? '<div class="gnote">Study guide and practice test are built a few days before, once your teacher has covered the material.</div>' : ''}
        ${t.needsRebuild ? `<div class="meta"><span class="pill bad">Refresh queued${t.rebuildReason ? ': ' + esc(t.rebuildReason) : ''}</span></div>` : ''}
        <div class="btnrow">${qs.length >= 5 ? `<button class="btn" data-quiz="${esc(prac.id)}">Practice test · ${qs.length}</button>` : ''}${prac ? link(prac.url, 'Full study page') : ''}${rev ? link(rev.artifact || rev.studyPage, 'Teacher review') : ''}</div></div>`;
    }).join('')}</div>` : '<p class="muted">No tests on your list right now.</p>');
    if (status?.classes?.length) h += sec('Where you are in each class', null, `<div class="s-list">${status.classes.map(c => `<div class="s-row" style="--cc:${colorOf(c)}"><span class="pip"><span class="dot" style="background:var(--cc)"></span></span><div class="body"><div class="t">${esc(c.cls)}</div>
      ${c.unit ? `<div class="meta">Unit: ${esc(c.unit)}</div>` : ''}${c.next ? `<div class="meta">Next: ${esc(c.next)}${c.nextDate ? ' · ' + fmt(c.nextDate) : ''}</div>` : ''}${c.prep ? `<div class="gnote">${inline(c.prep, {})}</div>` : ''}</div><span></span></div>`).join('')}</div>${status.updated ? `<p class="fresh">Checked ${fmt(status.updated)}</p>` : ''}`);
    const prs = kb.filter(d => d.type === 'practice').sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')));
    if (prs.length) h += sec('All practice sets', prs.length, `<div class="s-list">${prs.map(d => { const qs = parseQs(d), s = loadQ(d.id); return `<div class="s-row" style="--cc:${colorOf(d)}"><span class="pip"><span class="dot" style="background:var(--cc)"></span></span><div class="body"><div class="t">${esc(d.title || 'Practice')}</div>
      <div class="meta"><span>${esc(classOf(d)?.short || d.cls)}${d.created ? ' · ' + fmt(d.created) : ''}</span>${qs.length >= 5 ? `<span class="pill">${(s.got || []).length}/${qs.length} got it · ${Math.round((s.got || []).length / qs.length * 100)}%</span>` : ''}</div>
      <div class="btnrow">${qs.length >= 5 ? `<button class="btn" data-quiz="${esc(d.id)}">Practice</button>` : ''}${link(d.url, 'Open page')}<button class="linkish" data-doc="${esc(d.id)}">All questions</button></div></div><span></span></div>`; }).join('')}</div>`);
    const guides = kb.filter(d => d.type === 'studyguide' || d.type === 'guide' || d.type === 'test-prep').sort((a, b) => String(b.built || b.created || '').localeCompare(String(a.built || a.created || '')));
    if (guides.length) h += sec('All study guides', guides.length, `<div class="s-list">${guides.map(d => `<div class="s-row" style="--cc:${colorOf(d)}"><span class="pip"><span class="dot" style="background:var(--cc)"></span></span><div class="body"><div class="t">${esc(d.title || d.id)}</div><div class="meta"><span>${esc(classOf(d)?.short || d.cls || '')}${d.built ? ' · ' + fmt(d.built) : ''}</span>${link(d.url, 'Open')}<button class="linkish" data-doc="${esc(d.id)}">Details</button></div></div><span></span></div>`).join('')}</div>`);
    const lessons = kb.filter(d => d.type === 'lesson').sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    if (lessons.length) h += sec('Class notes by day', lessons.length, `<div class="s-list">${lessons.map(d => `<div class="s-row" style="--cc:${colorOf(d)}"><span class="pip"><span class="dot" style="background:var(--cc)"></span></span><div class="body"><div class="t"><button class="linkish" data-doc="${esc(d.id)}">${esc(d.title || d.id)}</button></div><div class="meta">${esc(classOf(d)?.short || d.cls || '')} · ${fmt(d.date)}</div>${d.summary ? `<div class="gnote clamp3">${esc(d.summary)}</div>` : ''}</div><span></span></div>`).join('')}</div>`);
    const items = (tips?.items || []).slice().sort((a, b) => (a.priority || 9) - (b.priority || 9));
    if (items.length) {
      const groups = [...new Set(['General', ...CLASSES.map(c => c.name), ...items.map(i => i.cls || 'General')])].filter(g => items.some(i => (i.cls || 'General') === g));
      h += sec('Tips from your assistant', null, `<div class="grid2">${groups.map(g => { const c = CLASSES.find(k => k.match.test(g)); return `<div class="card s-card" style="--cc:${c ? c.color : 'var(--gold)'}"><h3><span class="dot"></span>${esc(g)}</h3>${items.filter(i => (i.cls || 'General') === g).map(i => `<div class="tip"><b>${esc(i.title)}</b>${i.body ? `<p>${inline(i.body, {})}</p>` : ''}</div>`).join('')}</div>`; }).join('')}</div>`);
    }
    return h;
  }

  function quiz() {
    const q = st.quiz, idx = q.qs.map((_, i) => i).filter(i => (q.mode !== 'missed' || q.missed.has(q.qs[i].n)) && (q.topic === 'all' || q.qs[i].topic === q.topic));
    const topics = [...new Set(q.qs.map(x => x.topic))];
    const cur = idx.length ? q.qs[idx[Math.min(q.i, idx.length - 1)]] : null;
    return `<div class="btnrow"><button class="btn" id="qback">Back to Study</button>
      <label>Topic <select id="qtopic"><option value="all">All topics</option>${topics.map(t => `<option ${t === q.topic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <button class="btn" id="qmode" aria-pressed="${q.mode === 'missed'}">${q.mode === 'missed' ? 'Showing missed only' : 'Only the ones I missed'}</button></div>
      <h2 style="margin-top:16px">${esc(q.title)} <span class="n">${q.got.size}/${q.qs.length} got it · ${Math.round(q.got.size / q.qs.length * 100)}% · ${q.missed.size} missed</span></h2>
      ${cur ? `<div class="card s-card quiz"><div class="meta">Question ${Math.min(q.i, idx.length - 1) + 1} of ${idx.length} · ${esc(cur.topic)}</div>
        <p class="qq">${esc(cur.q)}</p>${q.shown ? `<p class="qa">${esc(cur.a)}</p>` : ''}
        <div class="btnrow">${q.shown ? `<button class="btn primary" data-q="got">Got it</button><button class="btn" data-q="miss">Missed it</button>` : '<button class="btn primary" data-q="show">Show answer</button>'}
        <button class="btn" data-q="prev">Back</button><button class="btn" data-q="next">Skip</button></div></div>` : '<p class="muted">No questions left in this view.</p>'}`;
  }

  function draw() {
    pref('tab', st.tab); pref('filter', st.filter); pref('view', st.view);
    const body = { today, list: checklist, grades: gradesTab, study }[st.tab]();
    main.innerHTML = `<div class="page"><h1>School</h1><p class="sub">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      ${header()}
      <div class="s-tabs" role="tablist">${[['today', 'Today'], ['list', 'Checklist'], ['grades', 'Grades'], ['study', 'Study']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${st.tab === k}">${l}</button>`).join('')}</div>
      <div class="s-panel">${body}</div></div>`;
    main.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; st.quiz = null; draw(); });
    main.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { st.schedDay = b.dataset.day; draw(); });
    main.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { st.filter = b.dataset.filter; draw(); });
    main.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { st.view = b.dataset.view; draw(); });
    main.querySelector('#sdone')?.addEventListener('click', () => { st.showDone = !st.showDone; draw(); });
    main.querySelectorAll('[data-task]').forEach(b => b.onchange = async () => {
      const t = tasks.find(x => x.id === b.dataset.task);
      try { await post('/api/task-done', { id: t.id, done: b.checked }); t.done = b.checked; draw(); }
      catch (err) { b.checked = !b.checked; alert(err.message); }
    });
    main.querySelector('#sadd')?.addEventListener('submit', async e => {
      e.preventDefault(); const f = new FormData(e.target);
      try { const r = await post('/api/task-add', { title: f.get('title'), cls: f.get('cls'), due: f.get('due'), kind: f.get('kind') }); tasks.push(r.task); draw(); }
      catch (err) { alert(err.message); }
    });
    main.querySelector('#simp')?.addEventListener('submit', async e => {
      e.preventDefault(); const f = new FormData(e.target);
      try { const r = await post('/api/task-import', { text: f.get('text'), donePast: f.get('donePast') === 'on' }); tasks.push(...r.tasks); draw(); if (!r.tasks.length) alert('Nothing new to add. Each line needs a title, and repeats are skipped.'); }
      catch (err) { alert(err.message); }
    });
    main.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      try { await post('/api/task-remove', { id: b.dataset.rm }); const i = tasks.findIndex(x => x.id === b.dataset.rm); if (i >= 0) tasks.splice(i, 1); draw(); }
      catch (err) { alert(err.message); }
    });
    main.querySelectorAll('[data-quiz]').forEach(b => b.onclick = () => {
      const d = kb.find(x => x.id === b.dataset.quiz), s = loadQ(d.id);
      st.quiz = { id: d.id, title: d.title || 'Practice', qs: parseQs(d), i: 0, shown: false, got: new Set(s.got || []), missed: new Set(s.missed || []), mode: 'all', topic: 'all' };
      st.tab = 'study'; draw();
    });
    if (st.quiz) {
      const q = st.quiz, save = () => saveQ(q.id, { got: [...q.got], missed: [...q.missed] });
      main.querySelector('#qback').onclick = () => { st.quiz = null; draw(); };
      main.querySelector('#qtopic').onchange = e => { q.topic = e.target.value; q.i = 0; q.shown = false; draw(); };
      main.querySelector('#qmode').onclick = () => { q.mode = q.mode === 'missed' ? 'all' : 'missed'; q.i = 0; q.shown = false; draw(); };
      main.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
        const idx = q.qs.map((_, i) => i).filter(i => (q.mode !== 'missed' || q.missed.has(q.qs[i].n)) && (q.topic === 'all' || q.qs[i].topic === q.topic));
        const cur = q.qs[idx[Math.min(q.i, idx.length - 1)]], a = b.dataset.q;
        if (a === 'show') q.shown = true;
        else if (a === 'got' || a === 'miss') { (a === 'got' ? q.got : q.missed).add(cur.n); (a === 'got' ? q.missed : q.got).delete(cur.n); save(); q.i = Math.min(q.i + 1, idx.length - 1); q.shown = false; }
        else if (a === 'prev') { q.i = Math.max(0, q.i - 1); q.shown = false; }
        else { q.i = Math.min(q.i + 1, idx.length - 1); q.shown = false; }
        draw();
      });
    }
  }
  draw();
}
