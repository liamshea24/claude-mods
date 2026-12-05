// Brain: a local server for your notes (the old Obsidian vault folder), Claude's memory and the school data
// the cloud routines write (synced into data/raw by the brain-sync task). Listens on 127.0.0.1 only.
// Writes only: vault notes you edits, creates, renames, captures or clips in Brain, data/local/done.json (tasks you ticks
// off) and data/local/pins.json (pinned notes).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = os.homedir();
export const PORT = Number(process.env.BRAIN_PORT || 4810);
export const VAULT = process.env.BRAIN_VAULT || path.join(HOME, 'Brain Notes');
const CLAUDE_PROJECTS = path.join(HOME, '.claude/projects');
const SKILLS = path.join(HOME, '.claude/skills');
const DASH = path.join(HERE, 'data/local/dash-system.json'); // built on this Mac by scripts/dash_snapshot.py
const RAW = path.join(HERE, 'data/raw');                       // copy of the cloud school database (tasks, kb, dash)
const DONE = path.join(HERE, 'data/local/done.json');          // tasks ticked off in Brain, pushed up by brain-sync
const PUBLIC = path.join(HERE, 'public');
const PINS = path.join(HERE, 'data/local/pins.json');          // notes you pinned in Brain
const SKIP = new Set(['.obsidian', '.git', '.trash', 'node_modules']);

// ---------- reading notes ----------
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

export function parseNote(text) {
  let fm = {}, body = text;
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) {
    body = text.slice(m[0].length);
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^\s*([\w-]+):\s*(.*)$/);
      if (kv && kv[2] !== '') fm[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
    }
  }
  const links = [...body.matchAll(/!?\[\[([^\]|#^]+)(?:[#^][^\]|]*)?(?:\|[^\]]*)?\]\]/g)].map(x => x[1].trim());
  return { fm, body, links };
}

// "30 Projects/x.md" -> "Projects"; root notes -> "Home"
export function clusterOf(rel) {
  const parts = rel.split('/');
  return parts.length === 1 ? 'Home' : parts[0].replace(/^\d+\s+/, '');
}

// When each vault note first appeared in the notes folder's git history (for the galaxy's history replay).
// git log is newest first, so the last time a path is seen is its oldest add.
export function parseGitAdds(out) {
  const m = new Map(); let t = 0;
  for (const l of out.split('\n')) { if (l.startsWith('@')) t = +l.slice(1) * 1000; else if (l.trim()) m.set(l.trim(), t); }
  return m;
}
let GIT_BORN = new Map();
const loadGitBorn = () => execFile('git', ['-C', VAULT, '-c', 'core.quotepath=off', 'log', '--diff-filter=A', '--format=@%at', '--name-only', '--', '*.md'],
  { maxBuffer: 50e6 }, (e, out) => { if (!e) GIT_BORN = parseGitAdds(out); });

export function buildIndex(vault = VAULT, projectsDir = CLAUDE_PROJECTS, skillsDir = SKILLS) {
  const notes = [];
  const add = (file, id, cluster, rel) => {
    const st = fs.statSync(file);
    const { fm, body, links } = parseNote(fs.readFileSync(file, 'utf8'));
    // born: the earliest sign of the note (its created: date, first git add, file birth, last edit)
    const created = Date.parse(fm.created), git = id.startsWith('v/') ? GIT_BORN.get(rel) : 0;
    const born = Math.min(st.mtimeMs, st.birthtimeMs || Infinity, created > 0 ? created : Infinity, git || Infinity);
    notes.push({ id, file, rel, title: path.basename(file, '.md'), cluster, fm, body, raw: links, mtime: st.mtimeMs, born });
  };
  if (fs.existsSync(vault)) for (const f of walk(vault)) {
    const rel = path.relative(vault, f);
    add(f, 'v/' + rel, clusterOf(rel), rel);
  }
  // Claude Code's per-project memory folders (outside the vault)
  if (fs.existsSync(projectsDir)) for (const proj of fs.readdirSync(projectsDir)) {
    const mem = path.join(projectsDir, proj, 'memory');
    if (!fs.existsSync(mem)) continue;
    for (const f of walk(mem)) {
      const rel = proj.replace(/^-Users-[^-]+-/, '') + '/' + path.relative(mem, f);
      add(f, 'm/' + rel, 'Claude project memory', rel);
    }
  }
  // your Claude skills (read-only), one note per ~/.claude/skills/<name>/SKILL.md
  if (fs.existsSync(skillsDir)) for (const name of fs.readdirSync(skillsDir)) {
    const f = path.join(skillsDir, name, 'SKILL.md');
    if (name.startsWith('.') || !fs.existsSync(f)) continue;
    add(f, 's/' + name, 'Skills', name + '/SKILL.md');
    notes.at(-1).title = name;
  }
  // Resolve [[links]] by file name, path, or a memory's `name:` slug.
  const byKey = new Map();
  const key = s => s.toLowerCase().replace(/\.md$/, '');
  for (const n of notes) {
    for (const k of [n.title, n.rel, n.fm.name]) if (k && !byKey.has(key(k))) byKey.set(key(k), n.id);
  }
  const byId = new Map(notes.map(n => [n.id, n]));
  for (const n of notes) {
    n.resolve = {};
    for (const r of n.raw) {
      const id = byKey.get(key(r)) || byKey.get(key(r.split('/').pop()));
      if (id) n.resolve[r] = id;
    }
    n.links = [...new Set(Object.values(n.resolve))].filter(id => id !== n.id);
    n.backlinks = [];
  }
  for (const n of notes) for (const t of n.links) byId.get(t).backlinks.push(n.id);
  return { notes, byId };
}

// Tags from `tags: [a, b]` / `tags: a` frontmatter plus inline #tags in the body.
export const tagsOf = n => new Set([...String(n.fm.tags || '').split(/[\s,[\]"']+/), ...[...n.body.matchAll(/(?:^|\s)#([\w/-]+)/g)].map(m => m[1])].filter(Boolean).map(t => t.toLowerCase()));

// Brain's stand-in for Obsidian Bases: notes filtered by folder, tag or any frontmatter key.
export function listNotes(index, { folder, tag, where = {} } = {}) {
  return index.notes.filter(n => n.id.startsWith('v/')
    && (!folder || n.rel.toLowerCase().startsWith(folder.toLowerCase().replace(/\/?$/, '/')))
    && (!tag || [...tagsOf(n)].some(t => t === tag.toLowerCase() || t.startsWith(tag.toLowerCase() + '/')))
    && Object.entries(where).every(([k, v]) => String(n.fm[k] ?? '').toLowerCase() === v.toLowerCase()));
}

// Gardening report (the Zettelkasten "structure notes"): what needs linking or fixing. Vault notes only.
export function garden(index) {
  const v = index.notes.filter(n => n.id.startsWith('v/') && !n.rel.startsWith('90 Templates/'));
  const row = n => ({ id: n.id, title: n.title });
  return {
    orphans: v.filter(n => !n.links.length && !n.backlinks.length).map(row),
    noOutLinks: v.filter(n => !n.links.length && n.backlinks.length).map(row),
    unresolved: v.flatMap(n => n.raw.filter(r => !n.resolve[r] && !/\.(?!md$)\w{2,5}$/.test(r)).map(link => ({ ...row(n), link }))),
    noType: v.filter(n => !n.fm.type && !n.fm.name).map(row),
  };
}

// Ranked keyword search (BM25 with a title boost), the keyless version of the OpenAI Cookbook's "search your own
// documents" and gbrain's default search. Every word counts; notes with all of them, or the exact phrase, rank first.
// shortcut: keyword only, no embeddings; add a local embedding model if you wants meaning-based search.
const words = s => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
export function rankSearch(index, q, limit = 40) {
  const terms = [...new Set(words(q))], phrase = q.toLowerCase().trim();
  if (!terms.length) return [];
  const docs = index.notes.map(n => { const t = words(n.title), b = words(n.body); return { n, t, b, len: b.length + t.length }; });
  const avg = docs.reduce((s, d) => s + d.len, 0) / docs.length || 1;
  const df = Object.fromEntries(terms.map(t => [t, docs.filter(d => d.t.includes(t) || d.b.includes(t)).length]));
  const hits = [];
  for (const d of docs) {
    let score = 0, found = 0;
    for (const t of terms) {
      const tf = d.b.filter(w => w === t).length + 3 * d.t.filter(w => w === t).length;
      if (!tf) continue;
      found++;
      const idf = Math.log(1 + (docs.length - df[t] + .5) / (df[t] + .5));
      score += idf * tf * 2.2 / (tf + 1.2 * (.25 + .75 * d.len / avg));
    }
    if (!found) continue;
    const title = d.n.title.toLowerCase(), body = d.n.body.toLowerCase();
    if (found === terms.length) score *= 2;
    if (title === phrase) score += 20; else if (title.includes(phrase)) score += 8;
    if (terms.length > 1 && body.includes(phrase)) score += 4;
    const at = body.indexOf(phrase), i = at >= 0 ? at : Math.max(0, body.indexOf(terms[0]));
    hits.push({ id: d.n.id, title: d.n.title, cluster: d.n.cluster, score,
      snippet: d.n.body.slice(Math.max(0, i - 60), i + 100).replace(/\s+/g, ' ').trim() });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

// New notes get a `created:` date so the galaxy's history replay knows when they began (you, 2026-11-29).
export function withCreated(text, day = new Date().toLocaleDateString('en-CA')) {
  if (/^---\n[\s\S]*?^created:/m.test(text.split(/\n---\n/)[0] + '\n')) return text;
  return text.startsWith('---\n') ? text.replace('---\n', `---\ncreated: ${day}\n`) : `---\ncreated: ${day}\n---\n${text}`;
}

// Point every [[link]] at a renamed note: keeps |alias, #heading and ^block, and path-style links.
export function rewriteLinks(text, oldRel, newRel) {
  const strip = r => r.replace(/\.md$/, ''), base = r => strip(r).split('/').pop();
  const re = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text
    .replace(new RegExp(`(!?\\[\\[)${re(strip(oldRel))}(?=\\s*(?:[#^|]|\\]\\]))`, 'gi'), `$1${strip(newRel)}`)
    .replace(new RegExp(`(!?\\[\\[)${re(base(oldRel))}(?=\\s*(?:[#^|]|\\]\\]))`, 'gi'), `$1${base(newRel)}`);
}

// Notes that name this one in plain text but don't link it yet (Obsidian's "unlinked mentions").
function unlinkedMentions(index, n) {
  if (n.title.length < 4) return [];
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${n.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu');
  return index.notes.filter(o => o.id !== n.id && !n.backlinks.includes(o.id) && re.test(o.body)).slice(0, 15).map(o => o.id);
}

// Untrusted input from the extension: keep only the known fields, with sane sizes and numbers.
const IC_GRADES = path.join(HERE, 'data/local/ic-grades.json');
const num = v => v === null || v === undefined || v === '' ? null : Number.isFinite(+v) && +v >= 0 && +v <= 200 ? +v : undefined;
export function icGrades(b) {
  if (!b || typeof b.term !== 'string' || b.term.length > 20 || !Array.isArray(b.classes) || b.classes.length > 25) return null;
  const classes = [];
  for (const c of b.classes) {
    const term = num(c?.term), final = num(c?.final);
    if (typeof c?.cls !== 'string' || !c.cls.trim() || c.cls.length > 80 || term === undefined || final === undefined) return null;
    classes.push({ cls: c.cls.trim(), term, final });
  }
  return { at: new Date().toISOString(), term: b.term, termDates: typeof b.termDates === 'string' ? b.termDates.slice(0, 40) : '',
    readAt: typeof b.readAt === 'string' ? b.readAt.slice(0, 30) : '', source: 'SIS via the SIS to Brain Chrome extension', classes };
}

// Brain's class name -> the SIS row: both start with the same word (for example Biology, Math)
export const icMatch = (rows, cls) => { const k = String(cls || '').toLowerCase().split(' ')[0]; return k ? rows.find(r => r.cls.toLowerCase().startsWith(k)) : undefined; };

// Reminders read live from the note (the 10-minute snapshot lags), so a tick shows everywhere at once.
// Same rule as scripts/dash_snapshot.py: every unticked line counts; raw is the exact line, used to tick it.
const REMINDERS = () => path.join(VAULT, '40 Personal/Reminders from Claude.md');
export function liveReminders(text) {
  return text.split('\n').map(l => l.trim()).map(l => [l, l.match(/^- \[ \] (?:(\d{4}-\d{2}-\d{2}) · )?(.+)$/)]).filter(([, m]) => m).map(([raw, m]) => {
    const linked = /\[\[/.test(m[2]);
    let t = m[2].replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (x, a, b) => b || a);
    if (linked) t = t.replace(/\s*\(\s*(project-[\w-]+|[\w' -]+)?\s*\)\s*$/, '');
    return { date: m[1] || null, text: t.trim(), raw };
  });
}

// The "Right now" callout on Home.md is the summary Claude keeps up to date.
export function homeSummary(index) {
  const home = index.byId.get('v/Home.md');
  if (!home) return null;
  const m = home.body.match(/^> \[!\w+\]\s*(.*)\n((?:>.*\n?)*)/m);
  if (!m) return null;
  return { title: m[1], lines: m[2].split('\n').map(l => l.replace(/^>\s?/, '')).filter(Boolean), resolve: home.resolve };
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

// The same paintings the Gallery app rotates on the desktop ("Title, Artist (Year).jpg").
const ART_DIR = process.env.BRAIN_ART || path.join(HOME, 'Pictures/Wallpaper Rotation');
function paintings() {
  try { return fs.readdirSync(ART_DIR).filter(f => /\.(jpe?g|png)$/i.test(f)); } catch { return []; }
}

// Files in the notes folder that are not notes (canvas maps, CSV logs).
const otherFiles = () => fs.existsSync(VAULT) ? walkAll(VAULT).filter(f => /\.(canvas|csv|txt|json)$/i.test(f)).map(f => path.relative(VAULT, f)) : [];
function walkAll(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name); e.isDirectory() ? walkAll(p, out) : out.push(p);
  }
  return out;
}

const coll = name => { // every doc in one synced collection, as {id, ...fields}
  const dir = path.join(RAW, name);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => ({ id: f.slice(0, -5), ...readJSON(path.join(dir, f), {}) }));
};
const dash = name => readJSON(path.join(RAW, 'dash', name + '.json'), null);
const SCHOOL_TYPES = new Set(['lesson', 'assignment', 'assignments', 'practice', 'studyguide', 'test', 'test-prep', 'class', 'week-plan', 'grades', 'guide', 'school', 'schedule', 'queue']);
const docKind = d => SCHOOL_TYPES.has(d.type) || (d.cls && d.type !== 'theme-art') ? 'school' : d.type === 'theme-art' || d.type === 'theme' ? 'art' : 'assistant';
const docIndex = d => ({ id: d.id, type: d.type || '', cls: d.cls || '', title: d.title || d.test || d.id, date: d.date || d.due || d.built || d.created || d.updated || '', url: d.url || d.studyPage || '' });

export function schoolData() {
  const done = readJSON(DONE, {});
  const tasks = coll('tasks').filter(t => t.title).map(t => ({ ...t, done: t.id in done ? !!done[t.id] : !!t.done, localDone: t.id in done }));
  const kb = coll('kb'), state = kb.find(d => d.id === 'routine-state');
  return {
    tasks, docs: kb.filter(d => docKind(d) === 'school'), overview: kb.find(d => d.id === 'overview') || null,
    lastGradesCheck: state?.lastGradesCheck || null,
    brief: dash('brief'), countdowns: dash('countdowns'), grades: dash('grades'), status: dash('status'), tips: dash('tips'),
  };
}
export function assistantData() {
  return { docs: coll('kb').filter(d => docKind(d) === 'assistant').map(docIndex), state: coll('kb').find(d => d.id === 'routine-state') || null };
}

// ---------- live connections (no Claude, no scheduled task) ----------
// Secrets live in the macOS Keychain (or the Linux keyring, via secret-tool), never in files: service "brain-canvas-token" (Canvas access token).
// The Canvas address comes from BRAIN_CANVAS, or from data/local/settings.json: { "canvas": "https://yourschool.instructure.com" } (bin/connect-canvas asks for it).
const CANVAS = String(process.env.BRAIN_CANVAS || readJSON(path.join(HERE, 'data/local/settings.json'), {}).canvas || '').trim().replace(/\/+$/, '');
const run = (cmd, args, ms = 15000) => new Promise(ok => execFile(cmd, args, { timeout: ms }, (err, out) => ok(err ? null : String(out).trim())));
export const IS_MAC = process.platform === 'darwin';
const KEYSTORE = IS_MAC ? 'Keychain' : 'keyring';
const sys = (abs, name) => (fs.existsSync(abs) ? abs : name); // the usual macOS path if it exists, else whatever is on PATH (Linux)
export const keychain = service => IS_MAC
  ? run('/usr/bin/security', ['find-generic-password', '-s', service, '-w'], 3000)
  : run('secret-tool', ['lookup', 'service', service], 3000); // Linux: GNOME keyring / KWallet through libsecret
export const cache = new Map(); // name -> {at, value}
// The last live answers are kept on disk (data/ is git-ignored) so the first page after a restart shows them at once.
const LIVECACHE = path.join(HERE, 'data/local/live-cache.json');
if (!process.env.NODE_TEST_CONTEXT) for (const [k, v] of Object.entries(readJSON(LIVECACHE, {}))) cache.set(k, { at: 0, value: v });
const saveLive = () => { try { fs.mkdirSync(path.dirname(LIVECACHE), { recursive: true }); fs.writeFileSync(LIVECACHE, JSON.stringify(Object.fromEntries([...cache].map(([k, c]) => [k, c.value])))); } catch {} };
// Stale-while-revalidate: an old value is returned at once and refreshed in the background,
// so a page never waits on Canvas, Gmail or the usage script once they have answered once.
const pending = new Map(); // name -> in-flight refresh
async function cached(name, ms, fn) {
  const c = cache.get(name);
  if (c && Date.now() - c.at < ms) return c.value;
  if (!pending.has(name)) pending.set(name, Promise.resolve().then(fn)
    .then(value => { cache.set(name, { at: Date.now(), value }); saveLive(); return value; })
    .finally(() => pending.delete(name)));
  if (c) { pending.get(name).catch(() => {}); return c.value; } // a failed background refresh keeps the old value
  return pending.get(name);
}
export function clearLive() { cache.clear(); }
async function canvasGet(token, p) {
  const out = []; let url = CANVAS + p;
  for (let page = 0; url && page < 10; page++) {
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('Canvas answered ' + r.status);
    out.push(...await r.json());
    url = (r.headers.get('link') || '').match(/<([^>]+)>;\s*rel="next"/)?.[1] || null;
  }
  return out;
}
// Assignments, due dates, submitted/missing and current grades, straight from Canvas.
// Canvas times are UTC; an 11:59 PM Eastern deadline must stay on its own day.
export const localDay = iso => { if (!iso) return ''; const d = new Date(iso), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export async function canvasLive() {
  return cached('canvas', 5 * 60e3, async () => {
    if (!CANVAS) return { connected: false, why: 'Canvas address not set: set BRAIN_CANVAS (see BUILD.md).' };
    const token = await keychain('brain-canvas-token');
    if (!token) return { connected: false, why: `The Canvas key in the ${KEYSTORE} is missing or empty.` };
    try {
      const start = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10);
      const [courses, items] = await Promise.all([
        canvasGet(token, '/api/v1/courses?enrollment_state=active&include[]=total_scores&per_page=50'),
        canvasGet(token, `/api/v1/planner/items?start_date=${start}&per_page=100`),
      ]);
      const name = Object.fromEntries(courses.map(c => [c.id, c.name]));
      return {
        connected: true, at: new Date().toISOString(),
        grades: courses.map(c => ({ courseId: c.id, cls: c.name, pct: c.enrollments?.[0]?.computed_current_score ?? null, letter: c.enrollments?.[0]?.computed_current_grade ?? null })).filter(g => g.pct != null),
        // only things you hand in or take; skip announcements, pages and weekly summaries
        items: items.filter(i => i.plannable?.title && ['assignment', 'quiz', 'discussion_topic'].includes(i.plannable_type)).map(i => ({
          id: `canvas-${i.course_id}-${i.plannable_id}`, title: i.plannable.title, cls: name[i.course_id] || '', due: localDay(i.plannable.due_at || i.plannable_date),
          dueAt: i.plannable.due_at || i.plannable_date || null, points: i.plannable.points_possible ?? null, kind: i.plannable_type,
          submitted: !!i.submissions?.submitted, missing: !!i.submissions?.missing, graded: !!i.submissions?.graded, late: !!i.submissions?.late,
          link: i.html_url ? CANVAS + i.html_url : null,
        })),
      };
    } catch (e) { return { connected: true, error: 'Canvas could not be reached: ' + e.message }; }
  });
}
// Google Classroom (your classes), read with Google's official API. Keychain: brain-google-client, brain-google-refresh.
async function googleToken() {
  const [client, refresh] = await Promise.all([keychain('brain-google-client'), keychain('brain-google-refresh')]);
  if (!client || !refresh) return null;
  const { client_id, client_secret } = JSON.parse(client);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id, client_secret, refresh_token: refresh, grant_type: 'refresh_token' }) });
  const t = await r.json(); if (!t.access_token) throw new Error('Google sign-in expired; run bin/connect-classroom again'); return t.access_token;
}
async function gGet(token, p) {
  const out = []; let pageToken = '';
  for (let i = 0; i < 10; i++) {
    const r = await fetch('https://classroom.googleapis.com/v1/' + p + (p.includes('?') ? '&' : '?') + 'pageSize=100' + (pageToken ? '&pageToken=' + pageToken : ''), { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Classroom answered ' + r.status);
    const key = Object.keys(j).find(k => Array.isArray(j[k])); if (key) out.push(...j[key]);
    if (!(pageToken = j.nextPageToken)) break;
  }
  return out;
}
export async function classroomLive() {
  return cached('classroom', 5 * 60e3, async () => {
    try {
      const token = await googleToken();
      if (!token) return { connected: false, why: 'Classroom is not connected yet.' };
      const courses = await gGet(token, 'courses?studentId=me&courseStates=ACTIVE');
      const items = [];
      await Promise.all(courses.map(async c => {
        const [work, subs] = await Promise.all([gGet(token, `courses/${c.id}/courseWork?orderBy=dueDate%20desc`), gGet(token, `courses/${c.id}/courseWork/-/studentSubmissions?userId=me`)]);
        const sub = Object.fromEntries(subs.map(s => [s.courseWorkId, s]));
        for (const w of work) {
          const d = w.dueDate, s = sub[w.id] || {};
          // Classroom due dates are UTC; turn them into the local day.
          const due = d ? localDay(new Date(Date.UTC(d.year, d.month - 1, d.day, w.dueTime?.hours ?? 23, w.dueTime?.minutes ?? 59)).toISOString()) : '';
          items.push({ id: `gc-${c.id}-${w.id}`, title: w.title, cls: c.name, due, kind: w.workType === 'MULTIPLE_CHOICE_QUESTION' || w.workType === 'SHORT_ANSWER_QUESTION' ? 'question' : 'assignment',
            points: w.maxPoints ?? null, link: w.alternateLink, submitted: ['TURNED_IN', 'RETURNED'].includes(s.state), missing: !!s.late && !['TURNED_IN', 'RETURNED'].includes(s.state),
            grade: s.assignedGrade ?? null });
        }
      }));
      return { connected: true, at: new Date().toISOString(), courses: courses.map(c => c.name), items };
    } catch (e) { return { connected: true, error: 'Classroom could not be reached: ' + e.message }; }
  });
}

// Classroom emails forwarded from the school account into the personal Gmail label School/Classroom,
// read over IMAP with an app password (Keychain: service brain-gmail-app, account = the address).
const GMAIL = process.env.BRAIN_GMAIL || '', LABEL = 'School/Classroom';
const MAILCACHE = path.join(HERE, 'data/local/classroom-mail.json');
function imap(pass, url, extra = []) { // curl speaks IMAP; the login goes in on stdin so it never shows in `ps`
  return new Promise(ok => {
    const p = execFile(sys('/usr/bin/curl', 'curl'), ['-s', '--max-time', '20', '-K', '-', ...extra, url], { maxBuffer: 8e6 }, (err, out) => ok(err ? null : String(out)));
    p.stdin.end(`user = "${GMAIL}:${pass.replace(/["\\]/g, '')}"\n`);
  });
}
const qp = s => s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
const decodeWord = s => s.replace(/=\?utf-8\?([QB])\?([^?]*)\?=/gi, (m, enc, t) => enc.toUpperCase() === 'B' ? Buffer.from(t, 'base64').toString('utf8') : Buffer.from(qp(t.replace(/_/g, ' ')), 'latin1').toString('utf8'));
export function parseClassroomMail(raw) {
  const head = raw.split(/\r?\n\r?\n/)[0].replace(/\r?\n[ \t]+/g, ' ');
  const subject = decodeWord(head.match(/^Subject: (.*)$/mi)?.[1] || '').trim(), date = head.match(/^Date: (.*)$/mi)?.[1];
  // prefer the text/plain part; fall back to stripped HTML
  const part = raw.match(/Content-Type: text\/plain[\s\S]*?\r?\n\r?\n([\s\S]*?)(?=\r?\n--)/i) || raw.match(/Content-Type: text\/html[\s\S]*?\r?\n\r?\n([\s\S]*?)(?=\r?\n--)/i);
  let body = part ? part[1] : raw;
  if (/Content-Transfer-Encoding: base64/i.test(part?.[0] || '')) body = Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
  else body = Buffer.from(qp(body), 'latin1').toString('utf8');
  const text = body.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>|<\/(p|div|tr|td|h\d)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"');
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const m = subject.match(/^(New assignment|New question|New material|New announcement|Due tomorrow|Due today|Returned|Missing|Assignment due)[^:]*:\s*"?(.+?)"?\s*$/i);
  const kind = (m?.[1] || '').toLowerCase(), title = m?.[2] || subject;
  const kindIdx = lines.findIndex(l => /^(new assignment|new question|new material|new announcement|due tomorrow|due today|returned|missing)/i.test(l));
  const cls = kindIdx > 0 ? lines.slice(0, kindIdx).reverse().find(l => !/notification settings|google classroom|translate|looks like/i.test(l)) || '' : '';
  const dueM = text.match(/Due (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})(?:,? (\d{4}))?/);
  let due = '';
  if (dueM) {
    const sent = date ? new Date(date) : new Date(), mon = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(dueM[1]) / 3;
    let y = dueM[3] ? +dueM[3] : sent.getFullYear(); if (!dueM[3] && mon < sent.getMonth() - 6) y++;
    due = `${y}-${String(mon + 1).padStart(2, '0')}-${String(+dueM[2]).padStart(2, '0')}`;
  }
  const link = (text.match(/https:\/\/classroom\.google\.com\/[^\s"<>)]+/) || [])[0] || null;
  return { subject, kind, title, cls, due, link, at: date ? new Date(date).toISOString() : null };
}
export async function classroomMail() {
  return cached('gmail', 5 * 60e3, async () => {
    const pass = await keychain('brain-gmail-app');
    if (!pass) return { connected: false, why: 'Gmail is not connected yet.' };
    const box = `imaps://imap.gmail.com:993/${encodeURIComponent(LABEL)}`;
    const since = new Date(Date.now() - 30 * 864e5).toUTCString().split(' ').slice(1, 4).join('-'); // 17-Oct-2026
    const res = await imap(pass, box, ['-X', `UID SEARCH SINCE ${since}`]);
    if (res == null) return { connected: true, error: 'Gmail could not be reached (check the app password with bin/connect-gmail).' };
    const uids = (res.match(/SEARCH([\d ]*)/)?.[1] || '').trim().split(/\s+/).filter(Boolean).slice(-80);
    const store = readJSON(MAILCACHE, {});
    for (const uid of uids) if (!store[uid]) { const raw = await imap(pass, `${box};UID=${uid}`); if (raw) store[uid] = parseClassroomMail(raw); }
    for (const k of Object.keys(store)) if (!uids.includes(k)) delete store[k];
    fs.mkdirSync(path.dirname(MAILCACHE), { recursive: true }); fs.writeFileSync(MAILCACHE, JSON.stringify(store));
    const mails = Object.values(store).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return { connected: true, at: new Date().toISOString(), count: mails.length, mails };
  });
}

// Rebuild usage/reminders/projects from this Mac's files when they are more than 10 minutes old.
// The file on disk is served straight away; a rebuild (about 15 s) runs in the background.
let dashRun = null;
async function freshDash() {
  let age = Infinity; try { age = Date.now() - fs.statSync(DASH).mtimeMs; } catch {}
  if (age > 10 * 60e3 && !dashRun) dashRun = run(process.env.BRAIN_PYTHON || sys('/usr/bin/python3', 'python3'), [path.join(HERE, 'scripts/dash_snapshot.py')], 30000).finally(() => { dashRun = null; });
  if (age === Infinity && dashRun) await dashRun; // first run ever: nothing to show yet
  return readJSON(DASH, null);
}
// ---------- Calendar feeds ----------
// A calendar's share link (iCloud "Public Calendar", or Google Calendar's secret iCal address) lists due dates Brain can show.
// The links are private, so they live in data/local/calendar-feeds.json: { "urls": ["webcal://..."] } (set it with bin/connect-calendar).
const FEEDS = path.join(HERE, 'data/local/calendar-feeds.json');
const icsUnesc = s => String(s || '').replace(/\\([nN,;\\])/g, (_, c) => /n/i.test(c) ? '\n' : c);
// Wall-clock time in an IANA zone -> the real instant.
function zonedInstant(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const at = t => { const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
    return new Date(guess - (at(guess) - guess));
  } catch { return new Date(y, mo - 1, d, h, mi, s); }
}
function icsDate(val, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(val).trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (m[4] === undefined) return { allDay: true, day: `${m[1]}-${m[2]}-${m[3]}`, at: new Date(y, mo - 1, d, 12) };
  const [h, mi, s] = [+m[4], +m[5], +(m[6] || 0)];
  const tz = /TZID=([^;:]+)/i.exec(params || '')?.[1];
  const at = m[7] ? new Date(Date.UTC(y, mo - 1, d, h, mi, s)) : tz ? zonedInstant(y, mo, d, h, mi, s, tz) : new Date(y, mo - 1, d, h, mi, s);
  return { allDay: false, day: localDay(at.toISOString()), at };
}
// The events of an .ics file: { title, notes, link, uid, start, end, repeats, cal }.
export function parseIcs(text) {
  const lines = [];
  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) { if (/^[ \t]/.test(raw) && lines.length) lines[lines.length - 1] += raw.slice(1); else lines.push(raw); }
  const out = []; let cal = '', ev = null;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') { ev = {}; continue; }
    if (l === 'END:VEVENT') { if (ev?.start) out.push({ title: icsUnesc(ev.SUMMARY).trim(), notes: icsUnesc(ev.DESCRIPTION), link: ev.URL || '', uid: ev.UID || '', start: ev.start, end: ev.end || null, repeats: !!ev.RRULE, cancelled: /CANCELLED/i.test(ev.STATUS || ''), cal }); ev = null; continue; }
    const i = l.indexOf(':'); if (i < 0) continue;
    const head = l.slice(0, i), val = l.slice(i + 1), name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
    if (!ev) { if (name === 'X-WR-CALNAME') cal = icsUnesc(val); continue; }
    if (name === 'DTSTART') ev.start = icsDate(val, params); else if (name === 'DTEND') ev.end = icsDate(val, params);
    else if (['SUMMARY', 'DESCRIPTION', 'URL', 'UID', 'RRULE', 'STATUS'].includes(name) && ev[name] === undefined) ev[name] = val;
  }
  return out;
}
// Due dates from a calendar: skip repeating events (your class meetings), cancelled ones, and anything long (not a deadline).
export function icsTasks(events, classes, now = Date.now()) {
  const from = new Date(now - 21 * 864e5).toISOString().slice(0, 10), to = new Date(now + 120 * 864e5).toISOString().slice(0, 10), items = [];
  for (const e of events) {
    if (!e.title || e.repeats || e.cancelled || !e.start || e.start.day < from || e.start.day > to) continue;
    if (!e.start.allDay && e.end && !e.end.allDay && e.end.at - e.start.at > 3 * 36e5) continue;
    if (e.start.allDay && e.end?.allDay && (e.end.at - e.start.at) > 1.5 * 864e5) continue;
    const hay = `${e.cal} ${e.title} ${e.notes}`, cls = (classes || []).find(c => { try { return new RegExp(c.match || c.short || c.name, 'i').test(hay); } catch { return false; } });
    items.push({ id: 'cal-' + crypto.createHash('sha1').update(e.uid || e.title + e.start.day).digest('hex').slice(0, 10), title: e.title, cls: cls?.name || e.cal || '', due: e.start.day,
      dueAt: e.start.allDay ? null : e.start.at.toISOString(), kind: /\b(test|exam|quiz)\b/i.test(e.title) ? 'test' : 'assignment', link: /^https?:\/\//.test(e.link) ? e.link : (e.notes.match(/https?:\/\/\S+/) || [''])[0] });
  }
  return items;
}
export async function calendarLive() {
  return cached('calendar', 10 * 60e3, async () => {
    const urls = (readJSON(FEEDS, {}).urls || []).map(u => String(u).trim().replace(/^webcal:/i, 'https:')).filter(Boolean);
    if (!urls.length) return { connected: false, why: 'No calendar link yet: run bin/connect-calendar.' };
    const classes = readJSON(path.join(HERE, 'data/local/classes.json'), {}).classes || [], items = [], errors = [];
    for (const u of urls) {
      try {
        if (!/^https:\/\//.test(u)) throw new Error('the link must start with webcal:// or https://');
        const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error('the calendar answered ' + r.status);
        items.push(...icsTasks(parseIcs(await r.text()), classes));
      } catch (e) { errors.push(e.message); }
    }
    return { connected: true, at: new Date().toISOString(), items, error: errors.length ? 'Calendar could not be read: ' + errors.join('; ') : undefined };
  });
}
// The routines' tasks, with Canvas's live status laid over them and new Canvas items added.
// Assignments you add by hand in Brain (data/local/manual-tasks.json): for anything Canvas and Classroom can't show you.
const MANUAL = path.join(HERE, 'data/local/manual-tasks.json');
const manualTasks = () => { const a = readJSON(MANUAL, []); return Array.isArray(a) ? a.filter(t => t && typeof t.id === 'string' && t.title) : []; };
const saveManual = a => { fs.mkdirSync(path.dirname(MANUAL), { recursive: true }); fs.writeFileSync(MANUAL, JSON.stringify(a, null, 1)); };
export function addManualTask(b) {
  const title = String(b.title || '').trim().slice(0, 160), due = /^\d{4}-\d{2}-\d{2}$/.test(b.due || '') ? b.due : '';
  if (!title) throw new Error('Give the assignment a name.');
  const t = { id: 'man-' + crypto.randomBytes(5).toString('hex'), title, cls: String(b.cls || '').slice(0, 100), due, kind: ['assignment', 'quiz', 'test'].includes(b.kind) ? b.kind : 'assignment', manual: true, added: new Date().toISOString() };
  saveManual([...manualTasks(), t]); return t;
}
// Many assignments at once: one per line, parts split by | or a tab, in any order: class, title, due date.
// "Gov | Chapter 5 reading | Dec 10"  "12/10 | Math | Unit 4 test"  "2026-12-10 | Latin | Vocab quiz"
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function parseDay(txt, today = new Date()) {
  const t = String(txt).trim().replace(/(\d)(st|nd|rd|th)\b/i, '$1'), p2 = n => String(n).padStart(2, '0'); let m, y, mo, d;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(t))) [mo, d, y] = [+m[1], +m[2], m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : 0];
  else if ((m = /^(?:[a-z]{3,9},?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/i.exec(t)) && MONTHS.includes(m[1].slice(0, 3).toLowerCase())) [mo, d, y] = [MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2], m[3] ? +m[3] : 0];
  else return '';
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  if (!y) { const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()), cand = [-1, 0, 1].map(k => today.getFullYear() + k); y = cand.sort((a, b) => Math.abs(new Date(a, mo - 1, d) - t0) - Math.abs(new Date(b, mo - 1, d) - t0))[0]; } // the year that puts it nearest to today
  return `${y}-${p2(mo)}-${p2(d)}`;
}
export function parseTaskList(text, classes, today = new Date()) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/).slice(0, 200)) {
    const parts = line.split(/\s*\|\s*|\t+/).map(x => x.trim()).filter(Boolean); if (!parts.length) continue;
    let due = '', cls = '', rest = [];
    for (const x of parts) {
      const dd = parseDay(x, today), c = (classes || []).find(k => { try { return new RegExp(k.match || k.short || k.name, 'i').test(x) && x.length <= 40; } catch { return false; } });
      if (dd && !due) due = dd; else if (c && !cls) cls = c.name; else rest.push(x);
    }
    const title = rest.sort((a, b) => b.length - a.length)[0]; if (!title) continue;
    out.push({ title: title.slice(0, 160), cls, due, kind: /\b(test|exam)\b/i.test(title) ? 'test' : /\b(quiz|qz|assessment)\b/i.test(title) ? 'quiz' : 'assignment' });
  }
  return out;
}
export function importManualTasks(text, donePast = false) {
  const classes = readJSON(path.join(HERE, 'data/local/classes.json'), {}).classes || [], have = manualTasks(), added = [];
  for (const it of parseTaskList(text, classes)) {
    if (have.some(t => t.title.toLowerCase() === it.title.toLowerCase() && (t.due || '') === it.due) || added.some(t => t.title.toLowerCase() === it.title.toLowerCase() && t.due === it.due)) continue;
    added.push({ id: 'man-' + crypto.randomBytes(5).toString('hex'), ...it, ...(donePast && it.due && it.due < localDay(new Date().toISOString()) ? { done: true } : {}), manual: true, added: new Date().toISOString() });
  }
  if (added.length) saveManual([...have, ...added]);
  return added;
}
export function removeManualTask(id) { const a = manualTasks(); if (!a.some(t => t.id === id)) return false; saveManual(a.filter(t => t.id !== id)); return true; }
export async function liveSchool() {
  const r = await liveSchoolCore(), done = readJSON(DONE, {});
  const mine = manualTasks().map(t => ({ ...t, source: 'Added by you', done: t.id in done ? !!done[t.id] : !!t.done }));
  return { ...r, tasks: [...r.tasks, ...mine] };
}
async function liveSchoolCore() {
  const base = schoolData(), [cv, gc, gm, cal] = await Promise.all([canvasLive(), classroomLive(), classroomMail(), calendarLive()]), done = readJSON(DONE, {});
  // Classroom items: match the routines' tasks by class + title (their ids differ), else add them.
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (const it of gc.items || []) {
    const t = base.tasks.find(x => x.cls && it.cls && norm(it.cls).includes(norm(x.cls).split(' ')[0]) && (norm(x.title).includes(norm(it.title)) || norm(it.title).includes(norm(x.title))));
    const status = { done: (t && t.id in done) ? !!done[t.id] : it.id in done ? !!done[it.id] : it.submitted || !!t?.done, missing: it.missing && !(t?.done), liveFrom: 'Classroom' };
    if (t) Object.assign(t, status, { due: it.due || t.due, link: t.link || it.link });
    else if (it.due && it.due >= new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10)) base.tasks.push({ id: it.id, title: it.title, cls: it.cls, due: it.due, kind: it.kind, points: it.points, link: it.link, ...status });
  }
  base.liveClassroom = { connected: !!gc.connected, at: gc.at, error: gc.error, why: gc.why };
  // Forwarded Classroom emails: assignments become tasks (matched to the routines' list by class + title); the rest is a feed.
  for (const m of (gm.mails || []).filter(x => /assignment|question|due/.test(x.kind)).sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
    const t = base.tasks.find(x => x.cls && m.cls && norm(m.cls).includes(norm(x.cls).split(' ')[0]) && (norm(x.title).includes(norm(m.title)) || norm(m.title).includes(norm(x.title))));
    const id = 'gm-' + crypto.createHash('sha1').update(m.cls + '|' + m.title).digest('hex').slice(0, 10);
    if (t) Object.assign(t, { due: m.due || t.due, link: t.link || m.link, liveFrom: t.liveFrom || 'Classroom email' });
    else if (m.due && m.due >= new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10)) {
      const ex = base.tasks.find(x => x.id === id);
      if (ex) Object.assign(ex, { due: m.due }); else base.tasks.push({ id, title: m.title, cls: m.cls, due: m.due, kind: /question/.test(m.kind) ? 'question' : 'assignment', link: m.link, done: !!done[id], liveFrom: 'Classroom email' });
    }
  }
  // Calendar feed (e.g. Classroom due dates shown in Apple Calendar): matched to what is already listed by title, else added.
  for (const it of cal.items || []) {
    const t = base.tasks.find(x => (x.id === it.id) || (norm(x.title) && (norm(x.title).includes(norm(it.title)) || norm(it.title).includes(norm(x.title))) && (!x.cls || !it.cls || norm(x.cls).split(' ')[0] === norm(it.cls).split(' ')[0] || it.due === x.due)));
    if (t) { if (!t.due) t.due = it.due; if (!t.link && it.link) t.link = it.link; continue; }
    base.tasks.push({ ...it, done: it.id in done ? !!done[it.id] : false, liveFrom: 'Calendar' });
  }
  base.liveCalendar = { connected: !!cal.connected, at: cal.at, error: cal.error, why: cal.why, count: (cal.items || []).length };
  base.classroomMail = { connected: !!gm.connected, at: gm.at, error: gm.error, why: gm.why, feed: (gm.mails || []).slice(0, 25) };
  if (!cv.items) return { ...base, live: cv };
  const byId = new Map(base.tasks.map(t => [t.id, t]));
  for (const it of cv.items) {
    const t = byId.get(it.id);
    // Canvas can't see paper or in-class hand-ins, so a 'done' from either side counts; your own tick wins.
    const status = { done: it.id in done ? !!done[it.id] : it.submitted || it.graded || !!t?.done, missing: it.missing && !(t?.done), liveFrom: 'Canvas' };
    if (t) Object.assign(t, status, { due: it.due || t.due });
    else if (it.due) base.tasks.push({ id: it.id, title: it.title, cls: it.cls, due: it.due, kind: /quiz/i.test(it.kind) ? 'quiz' : 'assignment', points: it.points, link: it.link, ...status });
  }
  if (base.grades?.classes && cv.grades) for (const g of base.grades.classes) {
    const lv = cv.grades.find(x => x.cls && g.cls && x.cls.toLowerCase().includes(g.cls.split(' ')[0].toLowerCase()));
    if (lv) Object.assign(g, { canvasPct: lv.pct, canvasLetter: lv.letter });
  }
  // Infinite Campus (SIS) grades, read from your own logged-in Chrome when you ask; stored only in data/local
  const ic = readJSON(IC_GRADES, null);
  if (ic && base.grades?.classes) for (const g of base.grades.classes) {
    const lv = icMatch(ic.classes, g.cls);
    if (lv) Object.assign(g, { icTerm: lv.term, icFinal: lv.final, icLabel: ic.term, icAt: ic.at });
  }
  return { ...base, live: { connected: true, at: cv.at, error: cv.error } };
}

// ---------- writes (from Brain's own page only) ----------
function readBody(req) {
  return new Promise((ok, bad) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 2e6) { bad(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { bad(e); } });
  });
}
// A vault-relative .md path that stays inside the vault and out of hidden folders, or null.
export function safeRel(rel) {
  if (typeof rel !== 'string' || !rel.endsWith('.md') || rel.length > 300) return null;
  const abs = path.resolve(VAULT, rel);
  if (!abs.startsWith(VAULT + path.sep)) return null;
  if (path.relative(VAULT, abs).split(path.sep).some(p => p.startsWith('.'))) return null;
  return abs;
}
async function write(req, url, json) {
  const origin = req.headers.origin || '';
  // the SIS-to-Brain Chrome extension posts grades from its own chrome-extension:// origin; nothing else may
  const fromExt = url.pathname === '/api/ic-grades' && /^chrome-extension:\/\/[a-p]{32}$/.test(origin);
  if (!(fromExt || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) || !(req.headers['content-type'] || '').startsWith('application/json')) return json({ error: 'Not allowed' }, 403);
  const b = await readBody(req);
  if (url.pathname === '/api/task-done') {
    // any task Brain shows can be ticked: the routines' list plus live Canvas, Classroom and Classroom-email tasks
    if (typeof b.id !== 'string' || !(coll('tasks').some(t => t.id === b.id) || (await liveSchool()).tasks.some(t => t.id === b.id))) return json({ error: 'Brain could not find that assignment any more. Reload the School tab and try again.' }, 404);
    const done = readJSON(DONE, {}); done[b.id] = !!b.done;
    fs.mkdirSync(path.dirname(DONE), { recursive: true }); fs.writeFileSync(DONE, JSON.stringify(done, null, 1));
    return json({ ok: true });
  }
  if (url.pathname === '/api/task-add') { try { return json({ ok: true, task: { ...addManualTask(b), source: 'Added by you', done: false } }); } catch (e) { return json({ error: e.message }, 400); } }
  if (url.pathname === '/api/task-import') { try { const t = importManualTasks(String(b.text || '').slice(0, 20000), !!b.donePast); return json({ ok: true, tasks: t.map(x => ({ ...x, source: 'Added by you', done: false })) }); } catch (e) { return json({ error: e.message }, 400); } }
  if (url.pathname === '/api/task-remove') return removeManualTask(String(b.id || '')) ? json({ ok: true }) : json({ error: 'That assignment was not added by hand, so Brain will not remove it.' }, 404);
  if (url.pathname === '/api/note-save') { // overwrite an existing note
    const abs = safeRel(b.rel);
    if (!abs || !fs.existsSync(abs) || typeof b.text !== 'string') return json({ error: 'Brain can only save notes that already exist in your notes folder.' }, 400);
    // Claude, the routines and vault sync write these files too: never save over a newer copy without asking
    if (!b.force && b.mtime && fs.statSync(abs).mtimeMs - b.mtime > 1) return json({ error: 'This note changed on disk after you opened it.', conflict: true }, 409);
    fs.writeFileSync(abs, b.text); return json({ ok: true, id: 'v/' + b.rel, mtime: fs.statSync(abs).mtimeMs });
  }
  if (url.pathname === '/api/note-rename') { // move or rename a note and fix every [[link]] to it
    const from = safeRel(b.rel), to = safeRel(b.to);
    if (!from || !fs.existsSync(from)) return json({ error: 'That note is not in your notes folder.' }, 400);
    if (!to) return json({ error: 'That name or folder is not allowed.' }, 400);
    if (fs.existsSync(to)) return json({ error: 'A note with that name already exists.' }, 409);
    const before = buildIndex(VAULT, '/nonexistent', '/nonexistent'), id = 'v/' + b.rel;
    const linkers = before.notes.filter(n => n.links.includes(id) && n.id.startsWith('v/'));
    fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(from, to);
    let fixed = 0;
    for (const n of linkers) {
      const file = n.file === from ? to : n.file, text = fs.readFileSync(file, 'utf8'), out = rewriteLinks(text, b.rel, b.to);
      if (out !== text) { fs.writeFileSync(file, out); fixed++; }
    }
    return json({ ok: true, id: 'v/' + b.to, fixed });
  }
  if (url.pathname === '/api/capture') { // one line onto today's daily note, made from the Daily template if needed
    const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
    if (!text) return json({ error: 'Nothing to capture.' }, 400);
    const now = new Date(), day = now.toLocaleDateString('en-CA'), rel = `Daily/${day}.md`, abs = safeRel(rel);
    if (!fs.existsSync(abs)) {
      const tpl = path.join(VAULT, '90 Templates/Daily.md');
      const start = fs.existsSync(tpl) ? fs.readFileSync(tpl, 'utf8').replaceAll('{{date}}', day).replaceAll('{{title}}', day) : `# ${day}\n`;
      fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, withCreated(start, day));
    }
    const cur = fs.readFileSync(abs, 'utf8');
    fs.appendFileSync(abs, `${cur.endsWith('\n') ? '' : '\n'}- ${now.toTimeString().slice(0, 5)} ${text}\n`);
    return json({ ok: true, id: 'v/' + rel });
  }
  if (url.pathname === '/api/clip') return json(...await clip(b.url));
  if (url.pathname === '/api/ic-grades') { // Infinite Campus (SIS) grades from the Chrome extension; kept only in data/local
    const g = icGrades(b);
    if (!g) return json({ error: 'Bad grades payload' }, 400);
    fs.mkdirSync(path.dirname(IC_GRADES), { recursive: true }); fs.writeFileSync(IC_GRADES, JSON.stringify(g, null, 1));
    return json({ ok: true, classes: g.classes.length });
  }
  if (url.pathname === '/api/reminder-done') { // tick one reminder: its exact line goes from "- [ ]" to "- [x]"
    const f = REMINDERS(), lines = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n') : [];
    const i = typeof b.raw === 'string' ? lines.findIndex(l => l.trim() === b.raw && l.trim().startsWith('- [ ] ')) : -1;
    if (i < 0) return json({ error: 'That reminder changed or is already ticked. Reload and try again.' }, 404);
    lines[i] = lines[i].replace('- [ ] ', '- [x] '); fs.writeFileSync(f, lines.join('\n'));
    return json({ ok: true });
  }
  if (url.pathname === '/api/pins') { // pinned notes live on disk so Brain.app and the Chrome window agree
    const pins = readJSON(PINS, []).filter(x => x !== b.id);
    if (typeof b.id !== 'string' || b.id.length > 400) return json({ error: 'Bad note id' }, 400);
    if (b.pinned) pins.unshift(b.id);
    fs.mkdirSync(path.dirname(PINS), { recursive: true }); fs.writeFileSync(PINS, JSON.stringify(pins.slice(0, 50)));
    return json(pins);
  }
  if (url.pathname === '/api/note-new') { // create a note; never overwrites
    const abs = safeRel(b.rel);
    if (!abs) return json({ error: 'That name or folder is not allowed.' }, 400);
    if (fs.existsSync(abs)) return json({ ok: true, id: 'v/' + b.rel, existed: true });
    fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, withCreated(typeof b.text === 'string' ? b.text : ''));
    return json({ ok: true, id: 'v/' + b.rel });
  }
  return json({ error: 'Not found' }, 404);
}

// Clip a web page into 50 Wiki/Sources with defuddle (kepano/defuddle, already installed for brain-wiki).
// Returns [body, status] for json(). execFile, never a shell; http(s) to public hosts only.
async function clip(raw) {
  let u; try { u = new URL(String(raw || '')); } catch { return [{ error: 'That is not a web address.' }, 400]; }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[|0\.)/.test(u.hostname)) return [{ error: 'Brain only clips public web pages.' }, 400];
  const bin = ['/opt/homebrew/bin/defuddle', '/usr/local/bin/defuddle', path.join(HOME, '.local/bin/defuddle')].find(f => fs.existsSync(f)) || 'defuddle';
  const out = await new Promise(ok => execFile(bin, ['parse', u.href, '--md', '--json'], { timeout: 30e3, maxBuffer: 20e6 }, (e, so) => ok(e ? null : so)));
  let d; try { d = JSON.parse(out); } catch { return [{ error: 'Brain could not read that page. It may block robots or need a sign-in.' }, 502]; }
  const title = (d.title || u.hostname).replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100) || u.hostname;
  let rel = `50 Wiki/Sources/${title}.md`;
  for (let i = 2; fs.existsSync(safeRel(rel)); i++) rel = `50 Wiki/Sources/${title} ${i}.md`;
  const fm = ['---', 'type: source', `source: ${u.href}`, d.author ? `author: ${String(d.author).replace(/\n/g, ' ')}` : '', d.published ? `published: ${String(d.published).slice(0, 10)}` : '', `clipped: ${new Date().toLocaleDateString('en-CA')}`, `created: ${new Date().toLocaleDateString('en-CA')}`, '---'].filter(Boolean).join('\n');
  const abs = safeRel(rel); fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, `${fm}\n# ${title}\n\n${d.description ? `> ${String(d.description).replace(/\n/g, ' ')}\n\n` : ''}${d.content || ''}\n`);
  return [{ ok: true, id: 'v/' + rel }, 200];
}

// ---------- http ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

export async function handler(req, res) {
  // Block DNS-rebinding: only answer requests addressed to this machine.
  const host = (req.headers.host || '').replace(/:\d+$/, '');
  if (!['localhost', '127.0.0.1'].includes(host)) { res.writeHead(403); return res.end(); }
  const url = new URL(req.url, 'http://localhost');
  const json = (obj, code = 200) => { res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  try {
    if (url.pathname === '/api/ping') return json({ ok: true });
    if (url.pathname === '/api/graph') {
      const index = buildIndex();
      return json({
        notes: index.notes.map(n => ({ id: n.id, title: n.title, cluster: n.cluster, deg: n.links.length + n.backlinks.length,
          desc: n.fm.description || '', type: n.fm.type || '', status: n.fm.status || '', mtime: n.mtime, born: n.born })),
        links: index.notes.flatMap(n => n.links.map(t => [n.id, t])),
        summary: homeSummary(index),
      });
    }
    if (url.pathname === '/api/note') {
      const index = buildIndex(), n = index.byId.get(url.searchParams.get('id') || '');
      if (!n) return json({ error: 'Note not found' }, 404);
      return json({ id: n.id, title: n.title, cluster: n.cluster, rel: n.rel, fm: n.fm, body: n.body, editable: n.id.startsWith('v/'),
        raw: n.id.startsWith('v/') ? fs.readFileSync(n.file, 'utf8') : null,
        resolve: n.resolve, links: n.links, backlinks: n.backlinks, mtime: n.mtime, mentions: unlinkedMentions(index, n) });
    }
    if (url.pathname === '/api/search') return json(rankSearch(buildIndex(), url.searchParams.get('q') || ''));
    if (url.pathname === '/api/pins') return json(readJSON(PINS, []));
    if (url.pathname === '/api/art') return json(paintings().map(f => ({ f, cap: f.replace(/\.\w+$/, '') })));
    if (url.pathname === '/art') {
      const f = url.searchParams.get('f');
      if (!paintings().includes(f)) { res.writeHead(404, HEADERS); return res.end(); } // only files listed in the folder
      res.writeHead(200, { ...HEADERS, 'Cache-Control': 'max-age=86400', 'Content-Type': f.endsWith('.png') ? 'image/png' : 'image/jpeg' });
      return fs.createReadStream(path.join(ART_DIR, f)).pipe(res);
    }
    if (req.method === 'POST') return await write(req, url, json);
    if (url.pathname === '/api/dash') {
      const d = { ...((await freshDash()) || dash('system') || {}) };
      if (fs.existsSync(REMINDERS())) d.reminders = liveReminders(fs.readFileSync(REMINDERS(), 'utf8'));
      return json(d);
    }
    if (url.pathname === '/api/classes') return json(readJSON(path.join(HERE, 'data/local/classes.json'), {})); // your classes and bell times (private, not in the repo)
    if (url.pathname === '/api/school') return json(await liveSchool());
    if (url.pathname === '/api/refresh') { clearLive(); return json({ ok: true }); }
    if (url.pathname === '/api/assistant') return json(assistantData());
    if (url.pathname === '/api/doc') {
      const id = url.searchParams.get('id') || '';
      const d = /^[\w.-]+$/.test(id) && coll('kb').find(x => x.id === id);
      return d ? json(d) : json({ error: 'Not found' }, 404);
    }
    if (url.pathname === '/api/files') return json(otherFiles());
    if (url.pathname === '/file') { // non-note files in the notes folder (Brain.canvas, CSV logs), shown as text
      const rel = url.searchParams.get('rel');
      if (!otherFiles().includes(rel)) { res.writeHead(404, HEADERS); return res.end(); }
      res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      return fs.createReadStream(path.join(VAULT, rel)).pipe(res);
    }
    if (url.pathname === '/api/templates') {
      const dir = path.join(VAULT, '90 Templates');
      return json(fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => ({ name: f.slice(0, -3), text: fs.readFileSync(path.join(dir, f), 'utf8') })) : []);
    }

    // static files from public/ only
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file = path.resolve(PUBLIC, rel);
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404, HEADERS); return res.end('Not found');
    }
    res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(JSON.stringify({ event: 'request_failed', path: url.pathname, error: e.code || e.name }));
    json({ error: 'Brain could not read that. Check the server log.' }, 500);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  http.createServer(handler).listen(PORT, '127.0.0.1', () => {
    console.log(`Brain on http://localhost:${PORT}`);
    liveSchool().catch(() => {}); freshDash().catch(() => {}); // warm the caches before the first page asks
    loadGitBorn(); setInterval(loadGitBorn, 30 * 60e3);
  });
}
