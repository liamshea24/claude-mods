// Your first name, shown in the greeting. scripts/fill-placeholders.sh replaces the placeholder from my-info.env.
const OWNER = '{{NAME}}';
// The galaxy look (Mycelium).

import { galaxy as mycelium } from './galaxies/mycelium.js';
import { renderSchool, personalCountdowns, configureSchool } from './school.js';
import { gauge } from './gauge.js';
import { initFx, splitReveal } from './fx.js';
import { initWheel } from './wheel.js';
import { initPop } from './pop.js';
import { renderCourses } from './courses.js';

const $ = s => document.querySelector(s);
const main = $('#main'), drawer = $('#drawer');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DAY = 864e5;
// Galaxy control icons: Lucide (ISC licence) paths, 16px, 1.5 stroke
const gi = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const GI = { out: gi('<path d="M5 12h14"/>'), in: gi('<path d="M5 12h14M12 5v14"/>'), reset: gi('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
  pause: gi('<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>'), play: gi('<path d="M6 3l14 9-14 9z"/>'), back: gi('<path d="m15 18-6-6 6-6"/>'),
  full: gi('<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>') };
let G = null, D = {}, S = [], SCH = {}, A = {}, view = '', galaxyApi = null, galaxyEl = null, PINS = [], CLS = {}, openId = null;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const recents = () => store.get('brain.recent', []).filter(id => G.notes.some(n => n.id === id));
const noteById = id => G.notes.find(n => n.id === id);
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200); }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = p => fetch(p).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const post = (p, body) => fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Brain could not save that.'); return j; });
const dial = (v, max, labels) => gauge(v, max, { labels });
const pct = n => n == null ? '–' : Math.round(n) + '%';
const meter = (v, max = 100, label = pct(v)) => `<span class="meter-row"><span class="meter"><i style="width:${Math.max(0, Math.min(100, (v || 0) / max * 100))}%"></i></span><b>${label}</b></span>`;
const daysTo = d => Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / DAY);
const fmtN = n => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
const ymd = d => d.toLocaleDateString('en-CA');
const today = () => ymd(new Date());
const dayName = s => new Date(s + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const ago = ms => { const d = Math.round((Date.now() - ms) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

// ---------- markdown (small, escapes everything first) ----------
function inline(s, resolve) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!?\[\[([^\]|#^]+)([#^][^\]|]*)?(?:\|([^\]]*))?\]\]/g, (m, t, h, a) => {
      const raw = t.trim().replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'), id = resolve?.[raw];
      return id ? `<a class="wl" href="#" data-note="${esc(id)}">${a || t}</a>` : `<a class="wl missing" title="No note with this name yet">${a || t}</a>`;
    })
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|obsidian:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
    .replace(/(^|\s)#([\w/-]+)/g, '$1<span class="tag">#$2</span>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
}
export function md(src, resolve) {
  const out = [], lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf = []; while (++i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i]); out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    if (/^>/.test(l)) {
      const buf = []; while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); i--;
      buf[0] = buf[0].replace(/^\[!(\w+)\][-+]?\s*/, (m, t) => `**${t[0].toUpperCase() + t.slice(1)}:** `);
      out.push(`<blockquote>${md(buf.join('\n'), resolve)}</blockquote>`); continue;
    }
    if (/^\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]); i--;
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim(), resolve));
      const body = rows.filter(r => !/^\|[\s:|-]+\|$/.test(r));
      out.push(`<div class="table-wrap"><table><tr>${cells(body[0]).map(c => `<th>${c}</th>`).join('')}</tr>${body.slice(1).map(r => `<tr>${cells(r).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s/.test(l)) {
      const ordered = /^\s*\d+\./.test(l), buf = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, '').replace(/^\[( |x)\]\s*/, (m, x) => x === 'x' ? '☑ ' : '☐ ')); i--;
      out.push(`<${ordered ? 'ol' : 'ul'}>${buf.map(b => `<li>${inline(b, resolve)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`); continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2], resolve)}</h${h[1].length}>`); continue; }
    if (/^---+\s*$/.test(l)) { out.push('<hr>'); continue; }
    if (l.trim()) out.push(`<p>${inline(l, resolve)}</p>`);
  }
  return out.join('\n');
}

// ---------- note drawer ----------
let dirty = false; // unsaved text in the editor: Close, Escape and other notes ask first
const leaveOK = () => !dirty || confirm('You have unsaved changes in this note. Throw them away?');
async function openNote(id, { force } = {}) {
  if (!force && !leaveOK()) return;
  dirty = false;
  let n;
  try { n = await api('/api/note?id=' + encodeURIComponent(id)); }
  catch { drawer.innerHTML = '<p>Brain could not open that note. It may have been moved or renamed.</p>'; drawer.hidden = false; return; }
  openId = id; store.set('brain.recent', [id, ...store.get('brain.recent', []).filter(x => x !== id)].slice(0, 30));
  const title = id => noteById(id)?.title || id, pinned = PINS.includes(id);
  const list = ids => ids.map(b => `<button class="linkish" data-note="${esc(b)}">${esc(title(b))}</button>`).join('');
  drawer.innerHTML = `
    <header><div><small class="muted">${esc(n.cluster)} · edited ${ago(n.mtime)}</small><h1>${esc(n.title)}</h1></div>
      <button class="btn" id="close" aria-label="Close note">Close</button></header>
    <div class="props">${Object.entries(n.fm).filter(([k]) => !['created'].includes(k)).slice(0, 6).map(([k, v]) => `<span class="pill">${esc(k)}: ${esc(v)}</span>`).join('')}</div>
    <div class="actions">
      ${n.editable ? '<button class="btn primary" id="edit">Edit</button>' : '<span class="pill">Read only (Claude project memory or a skill)</span>'}
      <button class="btn" id="pin" aria-pressed="${pinned}">${pinned ? 'Unpin' : 'Pin'}</button>
      ${n.editable ? '<button class="btn" id="rename">Rename or move</button>' : ''}
      <button class="btn" id="copylink" title="Copy a [[link]] to this note">Copy link</button>
      <button class="btn" id="locate">Show in galaxy</button>
    </div>
    <article class="md">${md(n.body, n.resolve)}</article>
    <section class="backlinks"><h2>Linked from ${n.backlinks.length} note${n.backlinks.length === 1 ? '' : 's'}</h2>
      ${list(n.backlinks) || '<p class="muted">Nothing links here yet.</p>'}</section>
    ${n.links.length ? `<section class="backlinks"><h2>Links to ${n.links.length} note${n.links.length === 1 ? '' : 's'}</h2>${list(n.links)}</section>` : ''}
    ${n.mentions?.length ? `<section class="backlinks"><h2>Mentioned without a link in ${n.mentions.length}</h2>${list(n.mentions)}</section>` : ''}`;
  drawer.hidden = false; drawer.scrollTop = 0; $('#close').focus();
  $('#close').onclick = closeNote;
  $('#locate').onclick = () => { location.hash = 'galaxy'; setTimeout(() => galaxyApi?.select(id), 50); };
  $('#pin').onclick = async () => { PINS = await post('/api/pins', { id, pinned: !PINS.includes(id) }); openNote(id); if (view === 'home') views.home(); };
  $('#copylink').onclick = () => navigator.clipboard?.writeText(`[[${n.title}]]`).then(() => toast(`Copied [[${n.title}]]`), () => toast('Copy did not work here.'));
  if (n.editable) {
    $('#edit').onclick = () => editNote(n);
    $('#rename').onclick = () => renameNote(n);
  }
  galaxyApi?.select(id);
}
async function renameNote(n) {
  const to = prompt('New name, with a folder if you want to move it. Links to it in other notes are updated.', n.rel.replace(/\.md$/, ''));
  if (!to || to.trim() === n.rel.replace(/\.md$/, '')) return;
  const rel = to.trim().replace(/[*?"<>|#^[\]:\\]/g, '').replace(/\.md$/, '') + '.md';
  try { const r = await post('/api/note-rename', { rel: n.rel, to: rel }); await refreshGraph(); PINS.includes(n.id) && (PINS = await post('/api/pins', { id: r.id, pinned: true })); openNote(r.id, { force: true }); toast(`Renamed. Fixed links in ${r.fixed} note${r.fixed === 1 ? '' : 's'}.`); }
  catch (e) { toast(e.message); }
}
function editNote(n) {
  drawer.querySelector('article').outerHTML = `<form class="editor" id="ed"><label class="sr" for="edtext">Note text</label>
    <textarea id="edtext" spellcheck="true">${esc(n.raw)}</textarea>
    <div class="suggest" id="sugg" role="listbox" hidden></div>
    <div class="actions"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" id="edcancel">Cancel</button>
      <span class="muted" id="edmsg" role="status">⌘S saves. Type [[ to link a note.</span></div></form>`;
  $('#edit').hidden = true; const ta = $('#edtext'); ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length;
  let mtime = n.mtime;
  ta.oninput = () => { dirty = true; linkSuggest(ta); };
  ta.onkeydown = e => {
    const sg = $('#sugg');
    if (!sg.hidden && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
      e.preventDefault(); e.stopPropagation();
      const items = [...sg.children], cur = items.findIndex(x => x.ariaSelected === 'true');
      if (e.key === 'Escape') { sg.hidden = true; return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const k = (cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((x, i) => x.ariaSelected = String(i === k)); return; }
      items[Math.max(cur, 0)]?.click(); return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); $('#ed').requestSubmit(); }
  };
  $('#edcancel').onclick = () => openNote(n.id);
  const save = async force => {
    $('#edmsg').textContent = 'Saving…';
    try {
      const r = await post('/api/note-save', { rel: n.rel, text: ta.value, mtime, force });
      mtime = r.mtime; dirty = false; await refreshGraph(); openNote(n.id, { force: true }); toast('Saved');
    } catch (err) {
      if (/changed on disk/.test(err.message)) {
        $('#edmsg').innerHTML = 'Someone else (Claude, a routine or sync) changed this note after you opened it. <button class="btn" type="button" id="edforce">Save mine anyway</button> <button class="btn" type="button" id="edreload">Load theirs</button>';
        $('#edforce').onclick = () => save(true);
        $('#edreload').onclick = () => { if (confirm('Load the newer copy and lose your edits?')) openNote(n.id, { force: true }); };
      } else $('#edmsg').textContent = err.message;
    }
  };
  $('#ed').onsubmit = e => { e.preventDefault(); save(false); };
}
// [[ autocomplete: notes whose title starts with (then contains) what is typed after the last [[
function linkSuggest(ta) {
  const sg = $('#sugg'), before = ta.value.slice(0, ta.selectionStart), m = before.match(/\[\[([^\]\n|#]{0,60})$/);
  if (!m) { sg.hidden = true; return; }
  const q = m[1].toLowerCase(), hits = G.notes.filter(n => n.title.toLowerCase().includes(q))
    .sort((a, b) => (b.title.toLowerCase().startsWith(q) - a.title.toLowerCase().startsWith(q)) || b.deg - a.deg).slice(0, 7);
  if (!hits.length) { sg.hidden = true; return; }
  sg.innerHTML = hits.map((n, i) => `<button type="button" role="option" aria-selected="${i === 0}" data-t="${esc(n.title)}">${esc(n.title)}<small>${esc(n.cluster)}</small></button>`).join('');
  sg.hidden = false;
  sg.querySelectorAll('button').forEach(b => b.onmousedown = e => {
    e.preventDefault();
    const start = ta.selectionStart - m[1].length, after = ta.value.slice(ta.selectionStart).replace(/^[^\]\n]*\]\]/, '');
    ta.value = ta.value.slice(0, start) + b.dataset.t + ']]' + after; ta.selectionStart = ta.selectionEnd = start + b.dataset.t.length + 2;
    sg.hidden = true; dirty = true; ta.focus();
  });
  sg.querySelectorAll('button').forEach(b => b.onclick = b.onmousedown);
}
async function newNote(rel, text = '') {
  const r = await post('/api/note-new', { rel, text }); await refreshGraph(); openNote(r.id, { force: true }); return r;
}
async function dailyNote() {
  const tpl = (await api('/api/templates')).find(x => x.name === 'Daily');
  return newNote(`Daily/${today()}.md`, (tpl?.text || '# {{date}}\n').replaceAll('{{date}}', today()).replaceAll('{{title}}', today()));
}
// G changed (save, new note, rename): the galaxy was built from the old graph, so build it again next time it shows
async function refreshGraph() {
  G = await api('/api/graph');
  if (galaxyApi) { galaxyApi.destroy(); galaxyApi = null; galaxyEl = null; if (view === 'galaxy') views.galaxy(); }
}

// ---------- school / assistant documents (from the synced cloud database) ----------
const NICE = k => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
function field(v) {
  if (v == null || v === '') return '<p class="muted">–</p>';
  if (typeof v === 'string') return md(v.replace(/ \|\| /g, '\n\n'), {});
  if (Array.isArray(v)) return `<ul>${v.map(x => `<li>${typeof x === 'object' ? field(x) : inline(String(x), {})}</li>`).join('')}</ul>`;
  if (typeof v === 'object') return `<dl class="kv">${Object.entries(v).map(([k, x]) => `<dt>${esc(NICE(k))}</dt><dd>${field(x)}</dd>`).join('')}</dl>`;
  return `<p>${esc(String(v))}</p>`;
}
async function openDoc(id) {
  let d; try { d = await api('/api/doc?id=' + encodeURIComponent(id)); } catch { return; }
  const { id: _, title, cls, type, url, ...rest } = d;
  drawer.innerHTML = `<header><div><small class="muted">${esc([cls, type].filter(Boolean).join(' · '))}</small><h1>${esc(title || d.test || id)}</h1></div>
    <button class="btn" id="close" aria-label="Close">Close</button></header>
    ${url ? `<div class="actions"><a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">Open study page</a></div>` : ''}
    <article class="md">${field(rest)}</article>`;
  drawer.hidden = false; drawer.scrollTop = 0; $('#close').focus(); $('#close').onclick = closeNote;
}
function closeNote() { if (!leaveOK()) return; dirty = false; openId = null; drawer.hidden = true; galaxyApi?.clear(); }
document.addEventListener('click', e => {
  const a = e.target.closest('[data-note]'), d = e.target.closest('[data-doc]');
  if (a) { e.preventDefault(); $('#results').hidden = true; openNote(a.dataset.note); }
  else if (d) { e.preventDefault(); openDoc(d.dataset.doc); }
});
addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'p')) { e.preventDefault(); palette(); return; }
  if (e.key === 'Escape') { if ($('#pal').open) return; if (!$('#results').hidden) $('#results').hidden = true; else if (!drawer.hidden) closeNote(); }
  if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
});

// ticking a reminder writes "- [x]" into Reminders from Claude, then it leaves every list at once
document.addEventListener('change', async e => {
  const b = e.target.closest?.('[data-rem]'); if (!b) return;
  try { await post('/api/reminder-done', { raw: b.dataset.rem }); D.reminders = (D.reminders || []).filter(r => r.raw !== b.dataset.rem); toast('Reminder done'); if (view !== 'galaxy') views[view](); }
  catch (err) { b.checked = false; toast(err.message); }
});

// ---------- search ----------
let qTimer;
$('#q').addEventListener('input', e => {
  clearTimeout(qTimer);
  qTimer = setTimeout(async () => {
    const q = e.target.value.trim(), box = $('#results');
    if (!q) { box.hidden = true; return; }
    const hits = await api('/api/search?q=' + encodeURIComponent(q));
    box.innerHTML = hits.length ? hits.map(h => `<button data-note="${esc(h.id)}"><b>${esc(h.title)}</b><small>${esc(h.cluster)}${h.snippet ? ' · …' + esc(h.snippet) + '…' : ''}</small></button>`).join('')
      : `<p class="pad muted">Nothing matches "${esc(q)}".</p>`;
    box.hidden = false;
  }, 120);
});

// ---------- quick open (⌘K): notes, pinned, recent, and the second-brain actions ----------
const fuzzy = (t, q) => { t = t.toLowerCase(); if (t.startsWith(q)) return 4; if (t.includes(q)) return 3; let i = 0; for (const c of t) if (c === q[i]) i++; return i === q.length ? 1 : 0; };
const isURL = s => /^https?:\/\/\S+$/i.test(s);
async function clipURL(u) {
  if (!u) return;
  toast('Clipping the page…');
  try { const r = await post('/api/clip', { url: u }); await refreshGraph(); openNote(r.id, { force: true }); toast('Clipped into 50 Wiki/Sources'); } catch (e) { toast(e.message); }
}
async function capture(text) {
  try { const r = await post('/api/capture', { text }); await refreshGraph(); toast('Added to today\'s daily note'); return r; } catch (e) { toast(e.message); }
}
function actions(q) {
  const go = (label, hash) => ({ label, hint: 'Go to', run: () => { location.hash = hash; } });
  return [
    { label: "Today's daily note", hint: 'Action', run: () => dailyNote().catch(e => toast(e.message)) },
    { label: 'Random note', hint: 'Action', run: () => { const v = G.notes.filter(n => n.id.startsWith('v/')); openNote(v[Math.floor(Math.random() * v.length)].id); } },
    { label: 'Clip a web page…', hint: 'Action', run: () => clipURL(prompt('Web address to clip into 50 Wiki/Sources')?.trim()) },
    { label: 'Show orphan notes (no links in or out)', hint: 'Action', run: () => { location.hash = 'notes'; setTimeout(() => views.notes('Orphans'), 0); } },
    go('Dashboard', 'home'), go('Second Brain (galaxy)', 'galaxy'), go('School', 'school'), go('Courses', 'courses'), go('Play chess against the bot', 'courses/chess/play'), go('Projects', 'projects'), go('Claude memory', 'memory'), go('All notes', 'notes'), go('Reminders (you\'s Assistant)', 'assistant'),
  ].filter(a => !q || fuzzy(a.label, q));
}
function palette() {
  const dlg = $('#pal'), inp = $('#palq'), box = $('#pall');
  let items = [], cur = 0, seq = 0;
  const noteItem = (n, hint) => ({ label: n.title, hint: hint || n.cluster, run: () => openNote(n.id) });
  const render = () => {
    box.innerHTML = items.map((it, i) => `<button role="option" id="pi${i}" aria-selected="${i === cur}" data-i="${i}"><span>${esc(it.label)}</span><small>${esc(it.hint || '')}</small>${it.snip ? `<em>${esc(it.snip)}</em>` : ''}</button>`).join('')
      || '<p class="muted pad">Nothing found.</p>';
    inp.setAttribute('aria-activedescendant', items.length ? 'pi' + cur : '');
    box.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  const build = () => {
    const q = inp.value.trim(), ql = q.toLowerCase(), my = ++seq; cur = 0;
    if (!q) {
      const pins = PINS.map(noteById).filter(Boolean), rec = recents().filter(id => !PINS.includes(id)).map(noteById).filter(Boolean).slice(0, 8);
      items = [...pins.map(n => noteItem(n, 'Pinned')), ...rec.map(n => noteItem(n, 'Recent')), ...actions('')];
    } else {
      const hits = G.notes.map(n => [n, fuzzy(n.title, ql)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || b[0].deg - a[0].deg).slice(0, 10).map(([n]) => noteItem(n));
      items = [...(isURL(q) ? [{ label: `Clip ${q}`, hint: 'into 50 Wiki/Sources', run: () => clipURL(q) }] : []), ...hits, ...actions(ql),
        ...(isURL(q) ? [] : [{ label: `New note "${q}"`, hint: 'in 40 Personal', run: () => newNote(`40 Personal/${q.replace(/[\\/:*?"<>|#^[\]]/g, '')}.md`, `# ${q}\n\n`).catch(e => toast(e.message)) },
        { label: `Capture "${q}"`, hint: "onto today's daily note", run: () => capture(q) }])];
      if (q.length >= 3 && !isURL(q)) api('/api/search?q=' + encodeURIComponent(q)).then(r => {
        if (my !== seq) return;
        const have = new Set(hits.map(h => h.label)), more = r.filter(h => !have.has(h.title)).slice(0, 8).map(h => ({ label: h.title, hint: 'Found in text', snip: h.snippet, run: () => openNote(h.id) }));
        items.splice(hits.length + (isURL(q) ? 1 : 0), 0, ...more); render();
      }).catch(() => {});
    }
    render();
  };
  const runAt = i => { const it = items[i]; if (!it) return; dlg.close(); it.run(); };
  inp.value = ''; inp.oninput = build;
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); runAt(cur); }
  };
  box.onclick = e => { const b = e.target.closest('[data-i]'); if (b) runAt(+b.dataset.i); };
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  if (!dlg.open) dlg.showModal();
  build(); inp.focus();
}
document.querySelectorAll('[data-palette]').forEach(b => b.onclick = palette);

// ---------- views ----------
function summaryHTML() {
  const s = G.summary;
  if (!s) return '<p class="muted">Add a "Right now" callout to Home.md and it shows here.</p>';
  return `<h2>${esc(s.title || 'Right now')}</h2><ul>${s.lines.map(l => `<li>${inline(l.replace(/^- /, ''), s.resolve)}</li>`).join('')}</ul>`;
}
const openTasks = () => S.filter(t => !t.done && t.due).sort((a, b) => a.due.localeCompare(b.due));
function dueBadge(t) {
  if (t.done) return '<span class="pill ok">Done</span>';
  if (t.missing) return '<span class="pill bad">Missing</span>';
  if (!t.due) return '<span class="pill">No date</span>';
  const d = Math.round((new Date(t.due + 'T12:00') - new Date(today() + 'T12:00')) / DAY);
  return d < 0 ? '<span class="pill bad">Past due</span>' : d === 0 ? '<span class="pill warn">Today</span>' : d === 1 ? '<span class="pill warn">Tomorrow</span>' : `<span class="pill">${d} days</span>`;
}
// "Next up": the one thing to do next, with a big dial that fills as the deadline gets closer (red once it is past due).
function heroHTML(tasks, late) {
  const next = late[0] || tasks[0];
  if (!next) return `<section class="hero clear"><div class="hero-main"><p class="hero-k">Next up</p><h2 class="hero-t">Clear track</h2><p class="hero-m">Nothing is due. A good time to get ahead or review notes.</p></div>${gauge(1, 1, { size: 'xl', flag: 'ok', wordmark: true, labels: ['7+', '5', '3', '1', '0'], redline: false, center: '<span class="dial-n">0</span><span class="dial-u">due</span>' })}</section>`;
  const d = Math.round((new Date(next.due + 'T12:00') - new Date(today() + 'T12:00')) / DAY), isLate = next.missing || d < 0;
  const big = isLate ? 'Late' : d === 0 ? 'Today' : d === 1 ? '1' : String(d), unit = isLate ? 'past due' : d === 0 ? 'due' : d === 1 ? 'day left' : 'days left';
  const p = isLate ? 1 : Math.max(0.05, 1 - Math.min(d, 7) / 7).toFixed(2), flag = isLate ? 'crit' : d <= 1 ? 'warn' : '';
  const rest = tasks.filter(t => t !== next).slice(0, 3);
  return `<section class="hero ${flag}"><div class="hero-main"><p class="hero-k">${isLate ? 'Catch up on' : 'Next up'}</p><h2 class="hero-t">${esc(next.title)}</h2>
    <p class="hero-m">${next.cls ? esc(next.cls) + ' · ' : ''}${isLate ? 'was due ' : 'due '}${dayName(next.due)}</p>
    ${rest.length ? `<ul class="hero-then">${rest.map(t => `<li><span class="day">${dayName(t.due).replace(/^\w+, /, '')}</span><span class="t">${esc(t.title)}</span></li>`).join('')}</ul>` : ''}</div>
    ${gauge(p, 1, { size: 'xl', flag, wordmark: true, labels: ['7+', '5', '3', '1', '0'], center: `<span class="dial-n">${big}</span><span class="dial-u">${unit}</span>` })}</section>`;
}
// Race week: the next seven days as a timing strip. Each cell shows how many things are due that day.
function weekHTML(tasks) {
  const cells = Array.from({ length: 7 }, (_, i) => { const dt = new Date(Date.now() + i * DAY), k = ymd(dt), due = tasks.filter(t => t.due === k);
    const heat = due.length >= 3 ? 'hot' : due.length ? 'some' : '';
    return `<a class="wk ${heat} ${i === 0 ? 'today' : ''}" href="#school" title="${esc(due.map(t => t.title).join('\n') || 'Nothing due')}"><span class="wd">${i === 0 ? 'Today' : dt.toLocaleDateString('en-US', { weekday: 'short' })}</span><b>${dt.getDate()}</b><span class="wn">${due.length ? due.length + ' due' : '–'}</span></a>`; });
  return `<nav class="weekstrip" aria-label="Next seven days">${cells.join('')}</nav>`;
}
function usageNumbers(n = 30) {
  const u = D.usage; if (!u) return null;
  const f = u.dayFields || [], tot = row => ['in', 'out', 'cr', 'cw'].reduce((s, k) => s + (row?.[f.indexOf(k)] || 0), 0);
  const day = back => ymd(new Date(Date.now() - back * DAY));
  const days = Array.from({ length: n }, (_, i) => { const k = day(n - 1 - i); return [k, tot(u.days[k])]; });
  const sum = (from, len) => Array.from({ length: len }, (_, i) => tot(u.days[day(from + i)])).reduce((a, b) => a + b, 0);
  const lim = k => u.limits?.find(l => l.kind === k);
  return { days, today: tot(u.days[today()]), yesterday: tot(u.days[day(1)]), week: lim('seven_day')?.pct, five: lim('five_hour')?.pct,
    weekReset: lim('seven_day')?.resetsAt, fiveReset: lim('five_hour')?.resetsAt, thisWeek: sum(0, 7), lastWeek: sum(7, 7), models: u.models || [] };
}
// Change since the last period, like a finance dashboard: "+12% vs yesterday". Up is good unless `upIsBad`.
function delta(now, before, label, upIsBad = false) {
  if (!before) return `<small class="delta">no ${label} to compare</small>`;
  const p = Math.round((now - before) / before * 100), up = p > 0, bad = upIsBad ? up : !up && p !== 0;
  return `<small class="delta ${p === 0 ? '' : bad ? 'down' : 'up'}">${up ? '▲' : p < 0 ? '▼' : '='} ${Math.abs(p)}% vs ${label}</small>`;
}
const fullN = n => Number(n || 0).toLocaleString('en-US');
const resetIn = iso => { if (!iso) return ''; const h = Math.round((Date.parse(iso) - Date.now()) / 36e5); return h <= 0 ? 'resets soon' : h < 24 ? `resets in ${h} h` : `resets ${new Date(iso).toLocaleDateString('en-US', { weekday: 'short' })} ${new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric' })}`; };
const limitMeter = (label, pctUsed, iso) => `<div class="lim"><p><b>${label}</b><span>${pct(pctUsed)} used · ${pct(100 - (pctUsed || 0))} left</span></p>${meter(pctUsed)}<div class="gscale"><span>${esc(resetIn(iso))}</span></div></div>`;
let usageRange = 30;

const views = {
  home() {
    const tasks = openTasks(), week = tasks.filter(t => t.due <= ymd(new Date(Date.now() + 7 * DAY)));
    const late = tasks.filter(t => t.due < today() || t.missing), u = usageNumbers(usageRange);
    const recent = [...G.notes].sort((a, b) => b.mtime - a.mtime).slice(0, 8);
    const editedIn = (from, to) => G.notes.filter(n => Date.now() - n.mtime >= from * DAY && Date.now() - n.mtime < to * DAY).length;
    const thisWk = editedIn(0, 7), lastWk = editedIn(7, 14);
    const max = u ? Math.max(...u.days.map(d => d[1]), 1) : 1, total = u ? u.days.reduce((s, d) => s + d[1], 0) : 0;
    const dueNextWeek = tasks.filter(t => t.due > ymd(new Date(Date.now() + 7 * DAY)) && t.due <= ymd(new Date(Date.now() + 14 * DAY))).length;
    const rems = D.reminders || [], jump = [...PINS.map(id => [id, 'Pinned']), ...recents().filter(id => !PINS.includes(id)).map(id => [id, 'Opened'])].filter(([id]) => noteById(id)).slice(0, 7);
    const row = (t, m, lead = '') => `<li>${lead}<span class="t">${t}</span>${m ? `<span class="m">${m}</span>` : ''}</li>`;
    const noteRow = (n, m) => row(`<button class="linkish" data-note="${esc(n.id)}">${esc(n.title)}</button>`, m);
    // Laid out like GitHub's 2026 home (your work first, short single-line lists) and the Glance/Homepage column dashboards
    main.innerHTML = `<div class="page home">
      <header class="home-head"><div><h1>${greeting()}, ${OWNER}.</h1>
        <p class="sub">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · ${fullN(G.notes.length)} notes · ${fullN(G.links.length)} links</p></div>
        <div class="home-actions"><button class="btn" data-palette>Quick open <kbd>⌘K</kbd></button><button class="btn" id="hcap">Capture</button><button class="btn" id="hday">Daily note</button></div></header>
      ${heroHTML(tasks, late)}
      ${weekHTML(tasks)}
      <div class="metrics">
        <div class="metric ${week.length ? 'warn' : 'ok'}"><span>Due in 7 days</span>${dial(week.length, 10)}<b>${week.length}</b><small>${dueNextWeek} the week after</small></div>
        <div class="metric ${late.length ? 'crit' : 'ok'}"><span>Past due or missing</span>${dial(late.length, 5)}<b style="color:${late.length ? 'var(--crit)' : 'inherit'}">${late.length}</b><small>${late.length ? '<a href="#school">open School</a>' : 'all caught up'}</small></div>
        <div class="metric"><span>Weekly Claude limit</span>${dial(u?.week, 100)}<b>${pct(u?.week)}</b><small>${esc(resetIn(u?.weekReset))}</small></div>
        <div class="metric"><span>Notes edited this week</span>${dial(thisWk, 50)}<b>${thisWk}</b>${delta(thisWk, lastWk, 'last week')}</div>
      </div>
      <div class="home-cols">
        <div class="col">
          <section class="card"><h2>Due soon <span class="n">${tasks.length}</span></h2><ul class="rows">
            ${tasks.slice(0, 6).map(t => row(esc(t.title), dueBadge(t), `<span class="day">${dayName(t.due).replace(/^\w+, /, '')}</span>`)).join('') || '<li class="muted">Clear track. Nothing due.</li>'}</ul>
            <a class="more" href="#school">All school work →</a></section>
          <section class="card"><h2>Reminders <span class="n">${rems.length}</span></h2><ul class="rows">
            ${rems.slice(0, 6).map(r => `<li><label class="rem t"><input type="checkbox" data-rem="${esc(r.raw || '')}" aria-label="Mark done: ${esc(r.text)}"><span>${inline(r.text, {})}</span></label></li>`).join('') || '<li class="muted">No reminders.</li>'}</ul>
            ${rems.length > 6 ? `<a class="more" href="#assistant">All ${rems.length} reminders →</a>` : ''}</section>
        </div>
        <div class="col">
          <section class="card summary">${summaryHTML()}</section>
          <section class="card"><h2>Jump back in</h2><ul class="rows">${jump.map(([id, why]) => noteRow(noteById(id), why)).join('') || '<li class="muted">Pin or open notes and they show here.</li>'}</ul></section>
          <section class="card"><h2>Recently edited</h2><ul class="rows">${recent.slice(0, 7).map(n => noteRow(n, `${esc(n.cluster)} · ${ago(n.mtime)}`)).join('')}</ul></section>
        </div>
        <div class="col">
          <section class="card"><h2>Claude usage</h2>
            ${u ? `<p class="kv-row"><span>Today</span><b>${fmtN(u.today)}</b></p>${delta(u.today, u.yesterday, 'yesterday', true)}
            <p class="kv-row"><span>This week</span><b>${fmtN(u.thisWeek)}</b></p>${delta(u.thisWeek, u.lastWeek, 'last week', true)}
            <div style="margin-top:14px">${limitMeter('Weekly', u.week, u.weekReset)}${limitMeter('5-hour', u.five, u.fiveReset)}</div>
            <h2 style="margin-top:6px">Models this month</h2>${u.models.map(([m, p]) => `<p class="lim-row"><span>${esc(m)}</span></p>${meter(p)}`).join('')}` : '<p class="muted">No usage file found.</p>'}</section>
          <section class="card"><h2>Projects lately</h2><ul class="rows">${(D.recent || []).slice(0, 6).map(p => row(esc(p.name), ago(Date.parse(p.last)))).join('') || '<li class="muted">No project activity file.</li>'}</ul>
            <a class="more" href="#projects">All projects →</a></section>
        </div>
      </div>
      ${personalCountdowns(SCH, esc) ? `<section class="card wide" style="margin-bottom:16px"><h2>Countdowns</h2>${personalCountdowns(SCH, esc)}</section>` : ''}
      <section class="card wide"><h2>Claude tokens per day <span class="n">${u ? `${usageRange}-day total ${fmtN(total)} · daily average ${fmtN(total / usageRange)} · busiest ${fmtN(max)}` : ''}</span>
        <span class="range" role="group" aria-label="Range">${[7, 30, 90].map(r => `<button data-range="${r}" aria-pressed="${r === usageRange}">${r === 7 ? 'Week' : r === 30 ? 'Month' : '3 months'}</button>`).join('')}</span></h2>
        ${u ? `<div class="chart"><div class="yaxis"><span>${fmtN(max)}</span><span>${fmtN(max / 2)}</span><span>0</span></div>
          <div class="bars labeled${usageRange > 30 ? ' dense' : ''}" role="img" aria-label="Daily Claude tokens">${u.days.map(([k, v]) => `<div title="${k}: ${fullN(v)} tokens">${usageRange <= 30 ? `<small>${v ? fmtN(v) : '0'}</small>` : ''}<i style="height:${Math.max(1, v / max * 78)}%"></i><em>${usageRange <= 30 || +k.slice(8) % 7 === 1 ? +k.slice(8) : ''}</em></div>`).join('')}</div></div>` : '<p class="muted">No usage file found.</p>'}
      </section></div>`;
    main.querySelector('[data-palette]').onclick = palette;
    $('#hday').onclick = () => dailyNote().catch(e => toast(e.message));
    $('#hcap').onclick = () => { const t = prompt("Capture a thought onto today's daily note"); if (t?.trim()) capture(t); };
    main.querySelectorAll('[data-range]').forEach(b => b.onclick = () => { usageRange = +b.dataset.range; views.home(); });
  },

  galaxy() {
    if (!galaxyEl) {
      let last = 0; try { last = +localStorage.getItem('brain.lastVisit') || 0; localStorage.setItem('brain.lastVisit', Date.now()); } catch {}
      const day = new Date().toLocaleDateString('en-US', { weekday: 'long' });
      galaxyEl = document.createElement('div'); galaxyEl.className = 'galaxy';
      galaxyEl.innerHTML = `<canvas aria-label="Galaxy of all notes. Click a star to open it, drag to turn, scroll to zoom, click a group name to fly in."></canvas>
        <div class="g-brand"><b>Brain</b><small><span id="fps">60</span> fps</small><button class="g-back" id="gback" hidden></button></div>
        <section class="g-text">
          <h1>Happy ${day}, ${OWNER}</h1>
          <p class="g-since">${last ? `Last visit ${ago(last)}` : `${G.notes.length} notes, ${G.links.length} links`}</p>
          <div class="g-gauges"><figure>${dial(G.notes.length, Math.max(100, Math.ceil(G.notes.length / 50) * 50))}<figcaption>${G.notes.length} notes</figcaption></figure><figure>${dial(G.links.length, Math.max(200, Math.ceil(G.links.length / 100) * 100))}<figcaption>${G.links.length} links</figcaption></figure></div>
          <div class="g-live-top"></div>
          <p class="g-label">Coming up</p>
          <ul class="g-up"></ul>
          <div class="g-live"></div>
        </section>
        <button class="g-pill g-home" id="ghome">Home</button>
        <a class="g-pill g-dash" href="#home">Dashboard</a>
        <div class="g-controls" role="toolbar" aria-label="Galaxy controls">
          <button id="gout" aria-label="Zoom out">${GI.out}</button><button id="gin" aria-label="Zoom in">${GI.in}</button>
          <button id="greset" aria-label="Reset view">${GI.reset}</button><button id="gpause" aria-label="Pause">${GI.pause}</button>
          <button id="gfull" aria-label="Full screen">${GI.full}</button></div>
        <div class="g-controls g-views" role="toolbar" aria-label="Notes">
          <button id="ghist" aria-pressed="false" title="Watch your notes appear in the order you made them">${GI.play}<span>Play history</span></button>
          <button data-palette title="Find any note, or run an action (⌘K)">Quick open <kbd>⌘K</kbd></button>
          <button id="gcap">Capture</button><button id="gday">Daily note</button></div>`;
    }
    // rebuilt on every visit, so anything done or changed elsewhere (tasks, reminders, pins, the summary) shows here too
    const prose = (G.summary?.lines || []).filter(l => !/refresh my Home summary|rewrites this box/i.test(l)).slice(0, 3).map(l => `<span>${inline(l.replace(/^- /, ''), G.summary.resolve)}</span>`).join(' '); // the galaxy shows the top 3 lines; Home shows the whole briefing
    const edited = G.notes.filter(n => Date.now() - n.mtime < DAY).length;
    galaxyEl.querySelector('.g-live-top').innerHTML = prose ? `<p class="g-prose">${prose}</p>` : '';
    galaxyEl.querySelector('.g-live').innerHTML = `${PINS.length ? `<p class="g-label">Pinned</p><ul class="g-pins">${PINS.map(noteById).filter(Boolean).slice(0, 6).map(n => `<li><button class="linkish" data-note="${esc(n.id)}">${esc(n.title)}</button></li>`).join('')}</ul>` : ''}
      <p class="g-links"><a href="#notes">${edited} note${edited === 1 ? '' : 's'} updated</a> <a href="#assistant">${(D.reminders || []).length} reminders</a> <a href="#memory">Claude memory</a> <a href="#projects">Projects</a></p>`;
    galaxyEl.querySelector('.g-up').innerHTML = openTasks().slice(0, 3).map(t => `<li><span>${dayName(t.due).replace(/^\w+, /, '')}</span>${esc(t.title)}</li>`).join('') || '<li><span>–</span>Nothing due</li>';
    main.replaceChildren(galaxyEl);
    if (!galaxyApi) {
      const q = s => galaxyEl.querySelector(s), back = q('#gback');
      const opts = {
        onPick: openNote, onClear: closeNote, reduced,
        onFps: f => { q('#fps').textContent = f; },
        onReplay: on => { const b = q('#ghist'); b.ariaPressed = String(on); b.innerHTML = on ? `${GI.pause}<span>Stop history</span>` : `${GI.play}<span>Play history</span>`; },
        onFocus: c => { back.hidden = !c; back.innerHTML = c ? `${GI.back}<span>${esc(c)}</span>` : ''; back.ariaLabel = c ? `Back to the whole galaxy from ${c}` : ''; galaxyEl.classList.toggle('focused', !!c); },
      };
      galaxyApi = mycelium(q('canvas'), G, opts);
      q('[data-palette]').onclick = palette;
      q('#ghist').onclick = () => opts.onReplay(galaxyApi.replay());
      q('#gday').onclick = () => dailyNote().catch(e => toast(e.message));
      q('#gcap').onclick = () => { const t = prompt('Capture a thought onto today\'s daily note'); if (t?.trim()) capture(t); };
      back.onclick = () => galaxyApi.back();
      q('#ghome').onclick = () => galaxyApi.reset();
      q('#gout').onclick = () => galaxyApi.zoom(1.3);
      q('#gin').onclick = () => galaxyApi.zoom(1 / 1.3);
      q('#greset').onclick = () => galaxyApi.reset();
      q('#gpause').onclick = e => { const p = galaxyApi.pause(); e.currentTarget.innerHTML = p ? GI.play : GI.pause; e.currentTarget.ariaLabel = p ? 'Play' : 'Pause'; };
      q('#gfull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    } else galaxyApi.start();
  },

  school() { renderSchool(main, { SCH, esc, inline, post }); },
  courses() { renderCourses(main, location.hash.slice(1).split('/')); },

  projects() {
    const notes = G.notes.filter(n => n.cluster === 'Projects').sort((a, b) => b.mtime - a.mtime);
    const tone = s => ({ active: 'ok', live: 'ok', paused: 'warn', closed: 'bad', idea: 'gold' }[s] || '');
    main.innerHTML = `<div class="page"><h1>Projects</h1><p class="sub">Status comes from Claude's memory index; notes come from 30 Projects.</p>
      <div class="grid">
        <section class="card wide table-wrap"><table><tr><th>Project</th><th>State</th><th>Where it stands</th><th>Last worked</th></tr>
          ${(D.projects || []).map(p => `<tr><td><b>${esc(p.name)}</b></td><td><span class="pill ${tone(p.state)}">${esc(p.state || '–')}</span></td><td><small class="muted">${esc(p.note)}</small></td><td style="white-space:nowrap">${p.last ? ago(Date.parse(p.last)) : '–'}</td></tr>`).join('')
            || '<tr><td colspan="4" class="muted">No project file from you\'s Assistant yet.</td></tr>'}
        </table></section>
        <section class="card wide"><h2>Project notes</h2><ul class="list">${notes.map(n => `<li><button class="linkish" data-note="${esc(n.id)}">${esc(n.title)}</button><span class="meta">${n.status ? `<span class="pill">${esc(n.status)}</span> ` : ''}${ago(n.mtime)}</span></li>`).join('')}</ul></section>
      </div></div>`;
  },

  memory() {
    const mem = G.notes.filter(n => n.cluster === 'Claude Memory' || n.cluster === 'Claude project memory' || n.cluster === 'Codex Memory');
    const groups = {};
    const KIND = { user: 'About you', feedback: 'How you like things done', reference: 'Where things live', hub: 'Hubs', project: 'Projects', lesson: 'Lessons' };
    for (const n of mem) {
      const area = n.id.match(/\/Lessons\/([^/]+)\//)?.[1];
      (groups[area ? 'Lessons: ' + area : KIND[n.type] || (n.cluster === 'Claude Memory' ? 'Other memory' : n.cluster)] ||= []).push(n);
    }
    main.innerHTML = `<div class="page"><h1>Claude memory</h1>
      <p class="sub">${mem.length} memory notes. These are the same files Claude reads and writes, so anything Claude learns shows up here and in the galaxy.</p>
      <div class="grid">${Object.entries(groups).sort((a, b) => b[1].length - a[1].length).map(([g, list]) => `
        <section class="card"><h2>${esc(g[0].toUpperCase() + g.slice(1))} <span class="n">${list.length}</span></h2><ul class="list">
          ${list.sort((a, b) => b.deg - a.deg).map(n => `<li><span><button class="linkish" data-note="${esc(n.id)}">${esc(n.title)}</button>${n.desc ? `<br><small class="muted">${esc(n.desc)}</small>` : ''}</span><span class="meta">${n.deg} links</span></li>`).join('')}
        </ul></section>`).join('')}</div></div>`;
  },

  notes(cluster = 'All') {
    const clusters = ['All', ...[...new Set(G.notes.map(n => n.cluster))].sort((a, b) => a.localeCompare(b)), 'Orphans'];
    // Orphans: notes nothing links to and that link nowhere, the ones a second brain loses (gardening)
    const list = G.notes.filter(n => cluster === 'All' || n.cluster === cluster || (cluster === 'Orphans' && !n.deg && n.id.startsWith('v/'))).sort((a, b) => b.mtime - a.mtime);
    const folders = [...new Set(G.notes.filter(n => n.id.startsWith('v/') && n.id.includes('/', 2)).map(n => n.id.slice(2, n.id.lastIndexOf('/'))))].sort();
    main.innerHTML = `<div class="page"><h1>All notes</h1><p class="sub">${G.notes.length} notes. Most recently edited first. New notes are saved in your notes folder, same as before.</p>
      <form class="newnote card" id="nn" style="margin-bottom:16px"><h2>New note</h2>
        <label>Folder <select id="nnf">${folders.map(f => `<option${f === 'Daily' ? '' : ''}>${esc(f)}</option>`).join('')}</select></label>
        <label>Title <input id="nnt" required maxlength="120" placeholder="Note title"></label>
        <label>Template <select id="nntpl"><option value="">Blank</option></select></label>
        <button class="btn primary">Create</button> <button class="btn" type="button" id="daily">Today's daily note</button> <span class="muted" id="nnmsg" role="status"></span></form>
      <div class="chips" role="group" aria-label="Filter by section">${clusters.map(c => `<button aria-pressed="${c === cluster}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <section class="card wide" id="files" hidden><h2>Other files in your notes folder</h2><ul class="list"></ul></section>
      <section class="card wide table-wrap"><table><tr><th>Note</th><th>Section</th><th>Links</th><th>Edited</th></tr>
        ${list.map(n => `<tr><td><button class="linkish" data-note="${esc(n.id)}">${esc(n.title)}</button></td><td>${esc(n.cluster)}</td><td>${n.deg}</td><td>${ago(n.mtime)}</td></tr>`).join('')}
      </table></section></div>`;
    main.querySelectorAll('[data-c]').forEach(b => b.onclick = () => views.notes(b.dataset.c));
    api('/api/files').then(fs => { if (!fs.length) return; $('#files').hidden = false; $('#files ul').innerHTML = fs.map(f => `<li><a href="/file?rel=${encodeURIComponent(f)}" target="_blank" rel="noopener">${esc(f.split('/').pop())}</a><span class="meta">${esc(f)}</span></li>`).join(''); }).catch(() => {});
    const fail = e => { $('#nnmsg').textContent = e.message; };
    let tpls = []; const tplSel = $('#nntpl'); // keep this render's select: a re-render must not get a second copy
    api('/api/templates').then(x => { tpls = x; tplSel.insertAdjacentHTML('beforeend', x.map(t => `<option>${esc(t.name)}</option>`).join('')); }).catch(() => {});
    $('#nn').onsubmit = e => {
      e.preventDefault(); const t = $('#nnt').value.trim().replace(/[\\/:*?"<>|#^[\]]/g, ''); if (!t) return;
      const tpl = tpls.find(x => x.name === $('#nntpl').value);
      newNote(`${$('#nnf').value}/${t}.md`, tpl ? tpl.text.replaceAll('{{date}}', today()).replaceAll('{{title}}', t) : `# ${t}\n\n`).catch(fail);
    };
    $('#daily').onclick = () => dailyNote().catch(fail);
  },

  assistant() {
    const st = A.state || {}, u = usageNumbers(), runs = Object.entries(st).filter(([k]) => /^last/.test(k)).map(([k, v]) => { const o = v && typeof v === 'object' ? v : { note: String(v) }, at = o.at || o.lastOk || (String(o.note).match(/^\d{4}-\d{2}-\d{2}/) || [''])[0]; return [k, { at, note: String(o.note || o.action || '').replace(/^\d{4}-\d{2}-\d{2}[^:]*:\s*/, ''), bad: o.ok === false }]; }).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
    main.innerHTML = `<div class="page"><h1>Extras</h1>
      <p class="sub">The extra things Claude does for you outside school. School work lives on the School tab.</p>
      <div class="grid">
        <div class="metrics">
          <div class="metric"><span>Reminders waiting</span><b>${(D.reminders || []).length}</b><small>from Claude</small></div>
          <div class="metric"><span>Claude tokens today</span><b>${u ? fmtN(u.today) : '–'}</b><small>${u?.models[0] ? esc(u.models[0][0]) + ' ' + pct(u.models[0][1]) : ''}</small></div>
          <div class="metric"><span>Weekly limit</span><b>${pct(u?.week)}</b><small>5-hour ${pct(u?.five)}</small></div>
          <div class="metric"><span>Projects tracked</span><b>${(D.projects || []).length}</b><small>${(D.recent || []).length} worked on lately</small></div>
        </div>
        ${st.signInNotes ? `<section class="card wide summary"><h2>Needs you</h2>${field(st.signInNotes)}</section>` : ''}
        <section class="card"><h2>Reminders from Claude <span class="n">${(D.reminders || []).length}</span></h2><ul class="list">${(D.reminders || []).map(r => `<li><label class="rem"><input type="checkbox" data-rem="${esc(r.raw || '')}" aria-label="Mark done: ${esc(r.text)}"><span>${inline(r.text, {})}</span></label><span class="meta">${esc(r.date || '')}</span></li>`).join('') || '<li class="muted">No reminders.</li>'}</ul></section>
        <section class="card"><h2>When the routines last ran</h2><ul class="list">${runs.map(([k, v]) => `<li><span>${esc(NICE(k.replace(/^last/, '')))}</span><span class="meta" style="white-space:normal;text-align:right">${v.at ? `<b>${esc(ago(Date.parse(v.at)))}</b> · ` : ''}${esc(v.note.slice(0, 90))}${v.bad ? ' · did not finish' : ''}</span></li>`).join('') || '<li class="muted">Not synced yet.</li>'}</ul></section>
        <section class="card"><h2>How the assistant works</h2><ul class="list">${(A.docs || []).map(d => `<li><button class="linkish" data-doc="${esc(d.id)}">${esc(d.title)}</button><span class="meta">${esc(d.type)}</span></li>`).join('')}</ul></section>
        <section class="card"><h2>Projects</h2><ul class="list">${(D.projects || []).map(p => `<li><span>${esc(p.name)}<br><small class="muted">${esc((p.note || '').slice(0, 120))}</small></span><span class="meta"><span class="pill">${esc(p.state || '–')}</span></span></li>`).join('')}</ul></section>
        <section class="card wide"><h2>Connections</h2><ul class="list">
          <li><span><b>Canvas</b> (if connected): live assignments, submitted/missing and grades.<br><small class="muted">${SCH.live?.connected ? (SCH.live.error ? esc(SCH.live.error) : 'Connected. Checked every 5 minutes while Brain is open.') : 'Not connected. In Canvas: Account › Settings › New access token, copy it, then run <code>~/Developer/brain/bin/connect-canvas</code> and paste it into the box. It stays in your Keychain.'}</small></span><span class="meta"><span class="pill ${SCH.live?.connected && !SCH.live.error ? 'ok' : 'warn'}">${SCH.live?.connected && !SCH.live.error ? 'live' : 'not connected'}</span></span></li>
          <li><span><b>Usage, reminders, projects</b>: rebuilt from this Mac's files whenever they are 10 minutes old.</span><span class="meta"><span class="pill ok">live</span></span></li>
          <li><span><b>Study guides, practice tests, class notes, brief</b>: written by your Assistant and Study Builder routines, copied in by Brain sync.</span><span class="meta"><span class="pill">3x a day</span></span></li>
          <li><span><b>Command line</b>: <code>brain-cli</code> lets Claude, Codex and the routines read and update Brain (<code>brain-cli help</code>).</span><span class="meta"><span class="pill ok">ready</span></span></li></ul></section>
        <section class="card wide"><h2>Keeping Brain up to date</h2><p class="muted" style="margin:0">Your cloud routines (Assistant and Study Builder) keep writing school work to their database. The <b>brain-sync</b> task on this Mac copies it into Brain a few times a day, pushes up anything you ticked off here, and refreshes usage and reminders. To sync now, ask Claude: "sync Brain". ${D.updated ? `Last usage sync ${ago(Date.parse(D.updated))}.` : ''}</p></section>
      </div></div>`;
  },
};

// ---------- animated backgrounds (React Bits). The button cycles through them and remembers your pick ----------
const BGS = [['silk', 'Silk'], ['aurora', 'Aurora'], ['iridescence', 'Iridescent'], ['galaxy', 'Galaxy'], ['threads', 'Threads'], ['rays', 'Light rays'], ['darkveil', 'Dark veil']];
function setBg(kind, say) {
  const i = Math.max(0, BGS.findIndex(b => b[0] === kind)), [k, name] = BGS[i];
  const ok = window.ReactBits?.background(k);
  store.set('brain.bg', k);
  $('#artbtn').textContent = 'Background: ' + name;
  if (say) toast(ok === false ? 'Your browser cannot draw this background (WebGL is off).' : name + ' background');
}
$('#artbtn').onclick = () => { const cur = BGS.findIndex(b => b[0] === store.get('brain.bg', 'silk')); setBg(BGS[(cur + 1) % BGS.length][0], true); };
// Smooth glass is plain CSS and fast on any machine. Fancy adds bending glass and blur, which asks a lot of the graphics chip.
function glassLabel() { $('#glassbtn').textContent = 'Glass: ' + (window.ReactBits?.glass() ? 'Fancy' : 'Smooth'); }
$('#glassbtn').onclick = () => { window.ReactBits?.setGlass(!window.ReactBits.glass()); glassLabel(); toast(window.ReactBits.glass() ? 'Fancy glass is on. If Brain feels slow, switch back to Smooth.' : 'Smooth glass is on.'); };

function route() {
  const v = (location.hash.slice(1) || 'home').split('/')[0];
  if (!views[v]) { location.hash = 'home'; return; }
  if (view === 'galaxy' && v !== 'galaxy') galaxyApi?.stop();
  document.documentElement.classList.toggle('space', v === 'galaxy');
  $('#artbtn').hidden = v === 'galaxy';
  view = v;
  document.querySelectorAll('.side nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.view === v));
  if (v === 'galaxy') document.querySelector('.side nav a[data-view=galaxy]').setAttribute('aria-current', 'page');
  { const links = [...document.querySelectorAll('.side nav a')], i = links.findIndex(l => l.hasAttribute('aria-current')), g = document.getElementById('gear'); if (g && i >= 0) g.innerHTML = `<b>${i + 1}</b><span>${esc(links[i].textContent)}</span>`; }
  window.ReactBits?.markFresh();
  views[v]();
  if (!window.ReactBits) animateNumbers(main);
  splitReveal(main);
  if (v !== 'galaxy') main.focus({ preventScroll: true });
}

// ---------- polish: numbers count up once when a page opens; cards get a soft spotlight that follows the pointer ----------
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
function animateNumbers(root) {
  if (REDUCED) return;
  root.querySelectorAll('.metric b, .dial-n').forEach(el => {
    const m = el.textContent.trim().match(/^(\d+)(%?)$/); if (!m) return;
    const to = +m[1]; if (to < 2) return;
    const t0 = performance.now(), dur = 750;
    const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + m[2]; if (k < 1) requestAnimationFrame(tick); };
    el.textContent = '0' + m[2]; requestAnimationFrame(tick);
  });
}
if (!REDUCED) addEventListener('pointermove', e => {
  const c = e.target.closest?.('.card, .hero, .metrics'); if (!c) return;
  const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
}, { passive: true });

initFx(); initWheel(); initPop(() => { if (view !== 'galaxy' && view !== 'courses') { window.ReactBits?.markFresh(); views[view](); } });
async function boot() {
  try {
    [G, D, SCH, A, PINS, CLS] = await Promise.all([api('/api/graph'), api('/api/dash').catch(() => ({})), api('/api/school').catch(() => ({})), api('/api/assistant').catch(() => ({})), api('/api/pins').catch(() => []), api('/api/classes').catch(() => ({}))]);
    configureSchool(CLS);
    S = SCH.tasks || [];
  } catch {
    main.innerHTML = '<p class="pad">Brain could not reach its server. Run <code>brain</code> in Terminal to start it, then reload.</p>'; return;
  }
  $('#sync').textContent = D.updated ? `Assistant data from ${ago(Date.parse(D.updated))}` : '';
  setBg(store.get('brain.bg', 'silk')); glassLabel();
  window.ReactBits?.watch(main); window.ReactBits?.sparkLayer();
  addEventListener('hashchange', route); route();
  setTimeout(refreshData, 20e3); setInterval(refreshData, 60e3); // the server refreshes Canvas, Gmail and usage in the background
  addEventListener('focus', refreshData);
}
// Pick up newer data quietly; redraw only when it changed and you aren't typing, editing or in the galaxy.
let lastRefresh = 0;
async function refreshData() {
  if (document.hidden || Date.now() - lastRefresh < 15e3) return;
  lastRefresh = Date.now();
  let d, sch, a;
  try { [d, sch, a] = await Promise.all([api('/api/dash'), api('/api/school'), api('/api/assistant')]); } catch { return; }
  const changed = JSON.stringify([d, sch, a]) !== JSON.stringify([D, SCH, A]);
  D = d; SCH = sch; A = a; S = SCH.tasks || [];
  $('#sync').textContent = D.updated ? `Assistant data from ${ago(Date.parse(D.updated))}` : '';
  const busy = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || !drawer.hidden || (view === 'school' && (() => { try { return localStorage.getItem('school.tab') === 'study'; } catch { return false; } })()); // don't reset a practice quiz
  if (changed && !busy && view !== 'galaxy' && view !== 'courses') views[view]();
}
boot();
