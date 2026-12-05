// The hands-on parts of Courses: a pretend terminal with missions, a small security toolbox, and the prompt builder.
import { Shell, MISSIONS, checkAnswer } from './term.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ---------- the terminal ----------
const T = { sh: new Shell(), log: [], cur: -1, solved: false, hintShown: false, hist: [], hi: 0 };
const doneIds = () => new Set(store.get('brain.term', []));

export function terminalPage(main, { crumbs, touch }) {
  const done = doneIds();
  if (T.cur < 0) { const i = MISSIONS.findIndex(m => !done.has(m.id)); T.cur = i < 0 ? 0 : i; }
  main.innerHTML = `<div class="page courses term-page">
    ${crumbs(['Courses', '#courses'], ['Ethical hacking', '#courses/cyber'], ['Terminal practice'])}
    <header class="home-head"><div><h1>Terminal practice</h1><p class="sub">A pretend computer where you cannot break anything. Type real commands to finish the missions.</p></div></header>
    <div class="termgrid">
      <aside class="card tmissions" aria-label="Missions"><h2>Missions</h2><ol id="mlist"></ol><p class="muted small" id="mcount"></p><button type="button" class="btn" id="treset">Reset the lab</button></aside>
      <section class="tmain">
        <div class="card mission" id="mission" aria-live="polite"></div>
        <div class="term" id="term"><div class="tout" id="tout" role="log" aria-label="Terminal output"></div>
          <form class="tin" id="tin" autocomplete="off"><label class="prompt" for="tcmd" id="tprompt"></label><input id="tcmd" type="text" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Type a command"></form></div>
        <p class="muted small">Tips: Tab finishes a name. The up arrow brings back your last command. Ctrl+L clears the screen. Type help to see every command.</p>
      </section></div></div>`;
  const $ = s => main.querySelector(s), out = $('#tout'), input = $('#tcmd'), term = $('#term');
  const line = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; out.append(d); return d; };
  const scroll = () => { out.scrollTop = out.scrollHeight; };
  const repaintLog = () => {
    out.textContent = '';
    if (!T.log.length) line('tl dim', 'Welcome to the practice lab. Your first mission is above. Type a command and press Enter.');
    for (const e of T.log) { if (e.kind === 'cmd') { const d = line('tl cmd', ''); const p = document.createElement('span'); p.className = 'prompt'; p.textContent = e.prompt + ' '; d.append(p, document.createTextNode(e.text)); } else line('tl ' + (e.kind || 'out'), e.text); }
    scroll();
  };
  const paintList = () => {
    const d = doneIds();
    $('#mlist').innerHTML = MISSIONS.map((m, i) => `<li><button type="button" data-m="${i}" class="${i === T.cur ? 'cur' : ''}"><span class="lchk ${d.has(m.id) ? 'on' : ''}" aria-hidden="true">${d.has(m.id) ? '✓' : i + 1}</span><span>${esc(m.title)}</span></button></li>`).join('');
    $('#mcount').textContent = `${d.size} of ${MISSIONS.length} done`;
    $('#mlist').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { T.cur = +b.dataset.m; T.solved = doneIds().has(MISSIONS[T.cur].id); T.hintShown = false; paintList(); paintMission(); input.focus(); });
  };
  const paintMission = () => {
    const m = MISSIONS[T.cur], all = doneIds().size === MISSIONS.length;
    $('#mission').innerHTML = `<div class="mhead"><span class="ctag">Mission ${T.cur + 1} of ${MISSIONS.length}</span>${T.solved ? '<span class="mdone">Solved</span>' : ''}</div><h2>${esc(m.title)}</h2><p>${esc(m.story)}</p>
      <p class="mgoal"><b>Goal</b> ${esc(m.goal)}</p>
      ${T.solved ? `<p class="mwhy"><b>Why it works</b> ${esc(m.why)}</p>` : ''}
      ${T.hintShown && !T.solved ? `<p class="mhint"><b>Hint</b> <code>${esc(m.hint)}</code></p>` : ''}
      <div class="mbtns">${!T.solved ? '<button type="button" class="btn" id="mhint">' + (T.hintShown ? 'Hide hint' : 'Show hint') + '</button>' : ''}${T.cur < MISSIONS.length - 1 ? `<button type="button" class="btn ${T.solved ? 'primary' : ''}" id="mnext">${T.solved ? 'Next mission' : 'Skip'}</button>` : ''}</div>
      ${all ? '<p class="mall"><b>All 14 missions done.</b> You can now read logs, chain commands, change permissions, decode text and do basic recon. Keep going with a real practice game like OverTheWire Bandit.</p>' : ''}`;
    $('#mhint')?.addEventListener('click', () => { T.hintShown = !T.hintShown; paintMission(); });
    $('#mnext')?.addEventListener('click', () => { T.cur = Math.min(MISSIONS.length - 1, T.cur + 1); T.solved = doneIds().has(MISSIONS[T.cur].id); T.hintShown = false; paintList(); paintMission(); input.focus(); });
  };
  const solve = () => {
    const m = MISSIONS[T.cur], d = doneIds(); d.add(m.id); store.set('brain.term', [...d]); T.solved = true; touch?.();
    T.log.push({ kind: 'ok', text: `Mission complete: ${m.title}` }); repaintLog(); paintList(); paintMission();
  };
  const prompt = () => { $('#tprompt').textContent = T.sh.prompt + ' '; };
  async function submit(text) {
    T.log.push({ kind: 'cmd', prompt: T.sh.prompt, text });
    if (text.trim()) { T.hist.push(text); T.hi = T.hist.length; }
    const m = MISSIONS[T.cur];
    if (/^\s*answer\b/.test(text)) {
      const a = text.replace(/^\s*answer\s*/, '');
      if (!m.answer) T.log.push({ text: 'This mission is not solved with an answer. Just run the commands.' });
      else if (!a) T.log.push({ text: 'Type your answer after the word: answer <your answer>' });
      else if (checkAnswer(m, a, T.sh)) { if (!T.solved) { repaintLog(); solve(); } else T.log.push({ kind: 'ok', text: 'Correct.' }); } else T.log.push({ kind: 'bad', text: 'Not quite. Check your command output and try again.' });
      repaintLog(); prompt(); return;
    }
    const r = await T.sh.run(text);
    if (r.clear) { T.log = []; repaintLog(); prompt(); return; }
    if (r.out) T.log.push({ text: r.out });
    repaintLog(); prompt();
    if (!T.solved && m.check?.({ cmd: text, out: r.out }, T.sh)) solve();
  }
  $('#tin').addEventListener('submit', e => { e.preventDefault(); const t = input.value; input.value = ''; submit(t); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); if (T.hi > 0) input.value = T.hist[--T.hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); input.value = T.hi < T.hist.length - 1 ? T.hist[++T.hi] : (T.hi = T.hist.length, ''); }
    else if (e.key === 'Tab') {
      e.preventDefault(); const { head, word, hits } = T.sh.complete(input.value);
      if (hits.length === 1) input.value = head + hits[0] + (hits[0].endsWith('/') ? '' : ' ');
      else if (hits.length > 1) { let p = hits[0]; for (const h of hits) while (!h.startsWith(p)) p = p.slice(0, -1); if (p.length > word.length) input.value = head + p; else { T.log.push({ kind: 'cmd', prompt: T.sh.prompt, text: input.value }, { text: hits.join('  ') }); repaintLog(); } }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); T.log = []; repaintLog(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'c') { e.preventDefault(); T.log.push({ kind: 'cmd', prompt: T.sh.prompt, text: input.value + '^C' }); input.value = ''; repaintLog(); }
  });
  term.addEventListener('click', () => { if (!getSelection().toString()) input.focus(); });
  $('#treset').onclick = () => { T.sh.reset(); T.log.push({ text: 'The lab has been put back how it started.' }); repaintLog(); prompt(); input.focus(); };
  T.solved = done.has(MISSIONS[T.cur].id);
  paintList(); paintMission(); repaintLog(); prompt();
}

// ---------- the toolbox ----------
const POOLS = [[/[a-z]/, 26], [/[A-Z]/, 26], [/\d/, 10], [/[^a-zA-Z0-9]/, 33]];
const COMMON = new Set(['123456', 'password', '12345678', 'qwerty', '123456789', '12345', '1234', '111111', '1234567', 'dragon', '123123', 'baseball', 'abc123', 'football', 'monkey', 'letmein', 'shadow', 'master', 'hunter2', 'password1', 'iloveyou', 'admin', 'welcome', 'login', 'princess', 'sunshine', 'qwerty123', 'p@ssw0rd', 'passw0rd']);
const span = secs => { if (secs < 1) return 'less than a second'; const u = [['year', 31557600], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]; if (secs > 31557600e9) return 'longer than the age of the universe'; for (const [n, s] of u) if (secs >= s) { const v = secs / s; return `${v >= 1e6 ? v.toExponential(1) : Math.round(v).toLocaleString('en-US')} ${n}${Math.round(v) === 1 ? '' : 's'}`; } return 'a moment'; };
const caesar = (t, k) => t.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + k + 26) % 26 + b); });

export function toolboxPage(main, { crumbs, touch }) {
  main.innerHTML = `<div class="page courses toolbox">
    ${crumbs(['Courses', '#courses'], ['Ethical hacking', '#courses/cyber'], ['Toolbox'])}
    <header class="home-head"><div><h1>Security toolbox</h1><p class="sub">Four small tools that show how the ideas in the lessons really work. Everything runs in your browser and nothing is sent anywhere.</p></div></header>
    <div class="toolgrid">
      <section class="card tool"><h2>Caesar cipher</h2><p class="muted small">Shift every letter along the alphabet. Slide the shift and watch the message change.</p>
        <label>Message<textarea id="cz-in" rows="2">HELLO WORLD</textarea></label><label>Shift: <b id="cz-k">3</b><input id="cz-s" type="range" min="0" max="25" value="3"></label>
        <p class="toolout" id="cz-out"></p><details><summary>Try all 25 shifts (how an attacker breaks it)</summary><pre class="code" id="cz-all"></pre></details></section>
      <section class="card tool"><h2>Base64</h2><p class="muted small">Not encryption: just a way of writing data as plain text. Anyone can reverse it.</p>
        <label>Text<textarea id="b6-in" rows="2">FLAG{this_is_not_secret}</textarea></label><p class="toolout" id="b6-enc"></p>
        <label>Decode this<textarea id="b6-dec" rows="2">U2VjdXJpdHkgaXMgZnVu</textarea></label><p class="toolout" id="b6-out"></p></section>
      <section class="card tool"><h2>SHA-256 hash</h2><p class="muted small">Change one letter and watch the whole fingerprint change.</p>
        <label>Text<input id="h-in" type="text" value="hunter2"></label><p class="toolout mono" id="h-out"></p></section>
      <section class="card tool"><h2>Password tester</h2><p class="muted small">An estimate for a random password. Nothing you type leaves this page, but do not test one you really use.</p>
        <label>Password<input id="pw-in" type="text" value="plum-tractor-orbit-vivid-lamp" autocomplete="off"></label><div class="pwbar"><i id="pw-bar"></i></div><p class="toolout" id="pw-out"></p></section>
    </div></div>`;
  const $ = s => main.querySelector(s);
  const cz = () => { const k = +$('#cz-s').value, t = $('#cz-in').value; $('#cz-k').textContent = k; $('#cz-out').textContent = caesar(t, k); $('#cz-all').textContent = Array.from({ length: 25 }, (_, i) => `${String(i + 1).padStart(2)}  ${caesar(t, i + 1)}`).join('\n'); };
  $('#cz-in').oninput = $('#cz-s').oninput = cz; cz();
  const b6 = () => { try { $('#b6-enc').textContent = btoa($('#b6-in').value); } catch { $('#b6-enc').textContent = 'Plain letters only, please.'; } try { $('#b6-out').textContent = atob($('#b6-dec').value.trim()); } catch { $('#b6-out').textContent = 'That is not valid base64.'; } };
  $('#b6-in').oninput = $('#b6-dec').oninput = b6; b6();
  let hv = 0;
  const hash = async () => { const v = ++hv, h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode($('#h-in').value)))].map(b => b.toString(16).padStart(2, '0')).join(''); if (v === hv) $('#h-out').textContent = h; touch?.(); };
  $('#h-in').oninput = hash; hash();
  const pw = () => {
    const p = $('#pw-in').value;
    if (!p) { $('#pw-out').textContent = 'Type a password to test.'; $('#pw-bar').style.width = '0'; return; }
    const pool = POOLS.reduce((s, [re, n]) => s + (re.test(p) ? n : 0), 0), bits = Math.log2(pool) * p.length, weak = COMMON.has(p.toLowerCase());
    const fast = Math.pow(2, bits) / 2 / 1e10, slow = Math.pow(2, bits) / 2 / 1e4;
    $('#pw-bar').style.width = Math.min(100, weak ? 4 : bits / 80 * 100) + '%'; $('#pw-bar').dataset.l = weak || bits < 40 ? 'bad' : bits < 60 ? 'mid' : 'good';
    $('#pw-out').textContent = weak ? 'This is one of the most common passwords. It would be guessed instantly.' : `About ${Math.round(bits)} bits. Against a stolen list hashed with a fast hash (10 billion guesses a second): ${span(fast)}. Against a slow hash like bcrypt (10,000 a second): ${span(slow)}. (Assumes the characters are random. Words and patterns are easier than this.)`;
  };
  $('#pw-in').oninput = pw; pw();
}

// ---------- the prompt builder ----------
const PARTS = [['goal', 'Goal', 'Who you are and why you are asking', 'I am a high school sophomore studying for an AP Gov quiz on Monday.'], ['context', 'Context', 'What it needs to know', 'We covered the three branches and checks and balances in class.'], ['task', 'Task', 'The one thing you want', 'Explain how the branches check each other.'], ['format', 'Format', 'How the answer should look', 'Short paragraphs, one real example each, then three practice questions, one at a time.'], ['limits', 'Limits', 'What to avoid, and when to ask me', 'Wait for my answer before saying if I am right. Do not write my homework.']];
export function promptLab(el) {
  el.innerHTML = `<h4>Prompt builder</h4><p class="muted small">Fill in any parts you like. The finished prompt appears at the bottom, ready to copy.</p>` +
    PARTS.map(([k, t, hint]) => `<label>${t}<span class="hint"> ${hint}</span><textarea data-k="${k}" rows="2"></textarea></label>`).join('') +
    `<div class="pbtns"><button type="button" class="btn" data-a="ex">Fill with an example</button><button type="button" class="btn" data-a="clear">Clear</button></div><pre class="code" data-out aria-live="polite"></pre><button type="button" class="btn primary" data-a="copy">Copy prompt</button>`;
  const out = el.querySelector('[data-out]'), val = k => el.querySelector(`[data-k=${k}]`).value.trim();
  const build = () => { const t = PARTS.map(([k, label]) => val(k) && (k === 'goal' ? val(k) : `${label}: ${val(k)}`)).filter(Boolean).join('\n\n'); out.textContent = t || 'Your prompt will appear here.'; return t; };
  el.addEventListener('input', build);
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'ex') PARTS.forEach(([k, , , ex]) => { el.querySelector(`[data-k=${k}]`).value = ex; });
    if (a === 'clear') el.querySelectorAll('textarea').forEach(t => { t.value = ''; });
    if (a === 'copy') { const t = build(); if (t) navigator.clipboard?.writeText(t).then(() => { e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy prompt'; }, 1500); }, () => { e.target.textContent = 'Select the text and copy it'; }); }
    build();
  });
  build();
}
