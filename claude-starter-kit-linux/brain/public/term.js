// A pretend Linux machine that lives in the page, for learning the command line safely. Nothing here touches your real files or network:
// the "lab" is a small made-up file system, and ping, nslookup and nmap only know about the made-up lab host.
const HOME = '/home/student';
const u8 = s => new TextEncoder().encode(s);
const b64 = s => btoa(s);

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function buildFS() {
  const root = { t: 'd', mode: 0o755, kids: {} }, lab = {};
  const walk = (p, make) => { let n = root; for (const part of p.split('/').filter(Boolean)) { if (!n.kids[part]) { if (!make) return null; n.kids[part] = { t: 'd', mode: 0o755, kids: {} }; } n = n.kids[part]; } return n; };
  const put = (p, data, mode = 0o644) => { const i = p.lastIndexOf('/'), d = walk(p.slice(0, i) || '/', true); d.kids[p.slice(i + 1)] = { t: 'f', mode, data }; };
  walk(HOME + '/projects', true); walk(HOME + '/documents/old/backup', true); walk(HOME + '/downloads', true); walk(HOME + '/logs', true);
  put(HOME + '/welcome.txt', 'Welcome to the practice lab.\nNothing in here is real, so you cannot break anything. Try things!\nType help to see the commands, or man <command> to read about one.\n');
  put(HOME + '/notes.txt', 'Reminders\n- the lab server is called lab.local\n- backups live somewhere under documents\n- ask before scanning any machine that is not yours\n');
  put(HOME + '/.secret', 'FLAG{dot_files_are_hidden_not_secret}\n');
  put(HOME + '/projects/hello.sh', '#!/bin/sh\n# a tiny script\necho Hello from the lab!\necho FLAG{scripts_need_x_permission}\n');
  put(HOME + '/documents/old/backup/flag.txt', 'FLAG{find_searches_the_whole_disk}\n');
  put(HOME + '/documents/report.txt', 'Quarterly report\nAll systems normal.\n');
  put(HOME + '/downloads/mystery.b64', b64('FLAG{base64_is_encoding_not_encryption}') + '\n');
  put(HOME + '/downloads/cipher.txt', 'WKH NHB LV XQGHU WKH PDW\n');
  put('/etc/hosts', '127.0.0.1 localhost\n10.0.0.5 lab.local\n');
  put('/etc/passwd', 'root:x:0:0:root:/root:/bin/bash\nstudent:x:1000:1000:Student:/home/student:/bin/bash\n');
  // logs are made by a seeded generator, so they are the same every time and the answers can be worked out
  const r = rng(7), pick = a => a[Math.floor(r() * a.length)], pad = n => String(n).padStart(2, '0');
  let auth = [];
  for (let i = 0; i < 90; i++) {
    const ip = `203.0.113.${1 + Math.floor(r() * 200)}`, user = pick(['root', 'admin', 'test', 'oracle', 'ubuntu']);
    auth.push(`Dec  4 ${pad(1 + Math.floor(i / 6))}:${pad(Math.floor(r() * 60))}:${pad(Math.floor(r() * 60))} lab sshd[${1000 + i}]: Failed password for ${user} from ${ip} port ${30000 + Math.floor(r() * 9000)} ssh2`);
  }
  auth.splice(61, 0, 'Dec  4 11:42:07 lab sshd[1161]: Accepted password for deploy from 10.0.0.7 port 51234 ssh2');
  put(HOME + '/logs/auth.log', auth.join('\n') + '\n');
  const paths = ['/', '/index.html', '/about', '/login', '/images/logo.png', '/css/site.css', '/api/items', '/contact'], ok = [200, 200, 200, 301, 304];
  let access = [], n404 = 0;
  for (let i = 0; i < 200; i++) {
    const bad = r() < .09, status = bad ? 404 : pick(ok), bytes = 200 + Math.floor(r() * 8000);
    if (bad) n404++;
    const size = String(bytes).replace(/404/g, '405');
    access.push(`10.0.0.${2 + Math.floor(r() * 30)} - - [04/Dec/2026:10:${pad(Math.floor(i / 4))}:${pad(Math.floor(r() * 60))} +0000] "GET ${bad ? pick(['/old-page', '/missing.png', '/admin', '/wp-login']) : pick(paths)} HTTP/1.1" ${status} ${status === 404 ? 162 : size}`);
  }
  lab.count404 = n404;
  put(HOME + '/logs/access.log', access.join('\n') + '\n');
  return { root, lab };
}

const MAN = {
  pwd: 'pwd: print the working directory, which is the folder you are in now.',
  ls: 'ls [-a] [-l] [folder]: list files. -a shows hidden files (names starting with a dot). -l shows permissions, owner and size.',
  cd: 'cd [folder]: move into a folder. cd .. goes up one level. cd on its own goes home.',
  cat: 'cat file...: print the contents of files.',
  grep: 'grep [-i] [-v] [-c] [-n] [-r] pattern [file...]: show lines that match a pattern. -i ignores case, -v shows lines that do NOT match, -c counts them, -n shows line numbers, -r searches folders.',
  wc: 'wc [-l] [-w] [-c] [file]: count lines, words and characters. wc -l counts lines.',
  head: 'head [-n N] [file]: show the first N lines (10 by default).', tail: 'tail [-n N] [file]: show the last N lines (10 by default).',
  sort: 'sort [-r] [-n]: sort lines. -r reverses, -n sorts numbers properly.', uniq: 'uniq [-c]: collapse repeated neighbouring lines. -c counts them. Usually used after sort.',
  tr: "tr 'set1' 'set2': swap characters. Ranges work: tr 'a-z' 'A-Z' makes text upper case.",
  echo: 'echo [-n] text: print text. -n leaves off the newline.',
  base64: 'base64 [-d] [file]: encode text as base64. -d decodes it. This is encoding, not encryption: anyone can reverse it.',
  sha256sum: 'sha256sum [file]: print a fingerprint (hash) of the input. The same input always gives the same hash, and one changed letter changes it completely.',
  find: 'find folder -name pattern [-type f|d]: search for files by name. * matches anything.',
  chmod: 'chmod mode file: change permissions. chmod +x file lets it run. chmod 754 file sets owner rwx, group r-x, everyone r--.',
  mkdir: 'mkdir [-p] folder: make a folder.', touch: 'touch file: make an empty file.', rm: 'rm [-r] file: delete a file (or folder with -r). There is no undo on a real machine.',
  cp: 'cp from to: copy a file.', mv: 'mv from to: move or rename a file.',
  ping: 'ping [-c N] host: check that a machine answers.', nslookup: 'nslookup name: ask DNS for the IP address of a name.', ip: 'ip addr: show this machine\'s network addresses.',
  nmap: 'nmap host: list the open ports on a machine. Only ever scan machines you own or have written permission to scan. Here it only knows the made-up lab server.',
  history: 'history: show the commands you have typed.', clear: 'clear: wipe the screen. Ctrl+L does the same.', reset: 'reset: put the whole lab back how it started.',
};
const HELP = ['pwd  ls  cd  cat  head  tail  grep  wc  sort  uniq  tr  echo', 'base64  sha256sum  find  chmod  mkdir  touch  rm  cp  mv', 'whoami  id  hostname  date  uname  history  clear  reset', 'ping  nslookup  ip  nmap', '', 'Pipes send one command into the next:  cat file | grep word | wc -l', 'Save output to a file with > :  ls > list.txt', 'Read how any command works with: man <command>', 'Press Tab to finish a name, and the up arrow to bring back a command.'].join('\n');

const tokenize = line => {
  const out = []; let cur = '', has = false, q = null;
  const push = () => { if (has) out.push({ t: 'w', v: cur }); cur = ''; has = false; };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i]; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (c === '\\' && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
    if (/\s/.test(c)) { push(); continue; }
    if (c === '|' || c === '>') { push(); if (c === '>' && line[i + 1] === '>') { out.push({ t: 'op', v: '>>' }); i++; } else out.push({ t: 'op', v: c }); continue; }
    cur += c; has = true;
  }
  if (q) throw new Error('unclosed quote');
  push(); return out;
};
const globRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
const modeStr = n => ['r', 'w', 'x'].map((c, i) => (n.mode & (4 >> i) << 6) ? c : '-').join('') + ['r', 'w', 'x'].map((c, i) => (n.mode & (4 >> i) << 3) ? c : '-').join('') + ['r', 'w', 'x'].map((c, i) => (n.mode & (4 >> i)) ? c : '-').join('');
const expandSet = s => s.replace(/(.)-(.)/g, (_, a, b) => { let o = ''; for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) o += String.fromCharCode(c); return o; });
const HOSTS = { 'lab.local': '10.0.0.5', '10.0.0.5': '10.0.0.5', localhost: '127.0.0.1', '127.0.0.1': '127.0.0.1' };

export class Shell {
  constructor() { this.reset(); this.hist = []; }
  reset() { const { root, lab } = buildFS(); this.root = root; this.lab = lab; this.cwd = HOME; }
  get prompt() { return `student@lab:${this.cwd === HOME ? '~' : this.cwd.startsWith(HOME + '/') ? '~' + this.cwd.slice(HOME.length) : this.cwd}$`; }

  resolve(p) {
    const parts = (p.startsWith('/') ? p : this.cwd + '/' + p.replace(/^~(?=\/|$)/, HOME)).split('/'), out = [];
    if (p.startsWith('~')) { parts.length = 0; parts.push(...(HOME + p.slice(1)).split('/')); }
    for (const x of parts) { if (!x || x === '.') continue; if (x === '..') out.pop(); else out.push(x); }
    return '/' + out.join('/');
  }
  node(p) { let n = this.root; for (const x of this.resolve(p).split('/').filter(Boolean)) { if (n.t !== 'd' || !n.kids[x]) return null; n = n.kids[x]; } return n; }
  parent(p) { const r = this.resolve(p), i = r.lastIndexOf('/'); return { dir: this.node(r.slice(0, i) || '/'), name: r.slice(i + 1) }; }
  write(p, data, append) {
    const { dir, name } = this.parent(p);
    if (!dir || dir.t !== 'd') return `bash: ${p}: No such file or directory`;
    if (dir.kids[name]?.t === 'd') return `bash: ${p}: Is a directory`;
    const old = dir.kids[name];
    if (old && !(old.mode & 0o200)) return `bash: ${p}: Permission denied`;
    dir.kids[name] = { t: 'f', mode: old?.mode ?? 0o644, data: (append && old ? old.data : '') + data };
    return '';
  }

  async run(line) {
    line = line.trim(); if (!line) return { out: '' };
    this.hist.push(line);
    let toks; try { toks = tokenize(line); } catch (e) { return { out: `bash: ${e.message}` }; }
    const cmds = [[]]; for (const t of toks) { if (t.t === 'op' && t.v === '|') cmds.push([]); else cmds[cmds.length - 1].push(t); }
    let stdin = null, out = '';
    for (let i = 0; i < cmds.length; i++) {
      const c = cmds[i]; let redirect = null; const args = [];
      for (let j = 0; j < c.length; j++) { if (c[j].t === 'op') { const f = c[++j]; if (!f || f.t !== 'w') return { out: 'bash: syntax error near unexpected token `newline\'' }; redirect = { to: f.v, append: c[j - 1].v === '>>' }; } else args.push(this.expand(c[j].v)); }
      if (!args.length) return { out: 'bash: syntax error near unexpected token `|\'' };
      const r = await this.exec(args[0], args.slice(1), stdin);
      if (r.clear) return { out: '', clear: true };
      if (redirect) { const e = this.write(redirect.to, r.out, redirect.append); stdin = ''; out = e; } else { stdin = r.out; out = r.out; }
    }
    return { out: out.replace(/\n$/, '') };
  }
  expand(s) { return s.replace(/\$(HOME|USER|PWD)\b/g, (_, k) => ({ HOME, USER: 'student', PWD: this.cwd }[k])); }

  read(args, stdin, cmd) {
    if (!args.length) return { text: stdin ?? '', err: '' };
    let text = '', err = '';
    for (const a of args) { const n = this.node(a); if (!n) err += `${cmd}: ${a}: No such file or directory\n`; else if (n.t === 'd') err += `${cmd}: ${a}: Is a directory\n`; else if (!(n.mode & 0o400)) err += `${cmd}: ${a}: Permission denied\n`; else text += n.data; }
    return { text, err };
  }
  flags(args) { const f = new Set(), rest = []; let nums = null; for (const a of args) { if (/^-\d+$/.test(a)) nums = +a.slice(1); else if (/^-[a-zA-Z]+$/.test(a)) for (const c of a.slice(1)) f.add(c); else rest.push(a); } return { f, rest, nums }; }
  lines(t) { return t === '' ? [] : t.replace(/\n$/, '').split('\n'); }

  async exec(cmd, a, stdin) {
    const ok = out => ({ out: out === '' || out.endsWith('\n') ? out : out + '\n' });
    if (cmd.includes('/') || cmd === 'sh' || cmd === 'bash') {
      const target = cmd === 'sh' || cmd === 'bash' ? a[0] : cmd, n = target && this.node(target);
      if (!n) return ok(`bash: ${target}: No such file or directory`);
      if (n.t === 'd') return ok(`bash: ${target}: Is a directory`);
      if (cmd.includes('/') && !(n.mode & 0o100)) return ok(`bash: ${cmd}: Permission denied`);
      let out = ''; for (const l of n.data.split('\n')) { if (!l.trim() || l.startsWith('#')) continue; const r = await this.run2(l); out += r; }
      return ok(out);
    }
    const { f, rest, nums } = this.flags(a);
    switch (cmd) {
      case 'help': return ok(HELP);
      case 'man': return ok(!rest[0] ? 'What manual page do you want? Try: man ls' : MAN[rest[0]] || `No manual entry for ${rest[0]}`);
      case 'clear': return { clear: true, out: '' };
      case 'reset': this.reset(); return ok('The lab has been put back how it started.');
      case 'history': return ok(this.hist.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n'));
      case 'pwd': return ok(this.cwd);
      case 'whoami': return ok('student');
      case 'id': return ok('uid=1000(student) gid=1000(student) groups=1000(student)');
      case 'hostname': return ok('lab');
      case 'date': return ok(new Date().toString());
      case 'uname': return ok(f.has('a') ? 'Linux lab 6.1.0 #1 SMP x86_64 GNU/Linux' : 'Linux');
      case 'sudo': return ok('sudo: there is no administrator account in this practice lab. On a real machine, sudo runs one command as the administrator, so be careful with it.');
      case 'exit': case 'logout': return ok('This is a practice lab, so there is nothing to log out of. Close the page when you are done.');
      case 'echo': { let s = rest.join(' '); if (f.has('e')) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); return { out: f.has('n') ? s : s + '\n' }; }
      case 'cd': { const t = rest[0] ?? HOME, n = this.node(t === '-' ? HOME : t); if (!n) return ok(`bash: cd: ${t}: No such file or directory`); if (n.t !== 'd') return ok(`bash: cd: ${t}: Not a directory`); this.cwd = this.resolve(t === '-' ? HOME : t); return ok(''); }
      case 'ls': {
        const targets = rest.length ? rest : ['.'], res = [];
        for (const t of targets) {
          const n = this.node(t); if (!n) { res.push(`ls: cannot access '${t}': No such file or directory`); continue; }
          let items = n.t === 'd' ? Object.entries(n.kids).sort((x, y) => x[0].localeCompare(y[0])) : [[t, n]];
          if (n.t === 'd' && !f.has('a')) items = items.filter(([k]) => !k.startsWith('.'));
          if (n.t === 'd' && f.has('a')) items = [['.', n], ['..', n], ...items];
          const body = f.has('l') ? items.map(([k, v]) => `${v.t === 'd' ? 'd' : '-'}${modeStr(v)} 1 student student ${String(v.t === 'd' ? 4096 : v.data.length).padStart(5)} Dec  4 10:00 ${k}`).join('\n') : items.map(([k]) => k).join('  ');
          res.push((targets.length > 1 ? t + ':\n' : '') + body);
        }
        return ok(res.join('\n\n'));
      }
      case 'cat': { const { text, err } = this.read(rest, stdin, 'cat'); return ok(err + text); }
      case 'head': case 'tail': {
        let k = 10; const files = [];
        for (let i = 0; i < a.length; i++) { if (a[i] === '-n') k = +a[++i] || 10; else if (/^-\d+$/.test(a[i])) k = +a[i].slice(1); else files.push(a[i]); }
        const { text, err } = this.read(files, stdin, cmd), L = this.lines(text);
        return ok(err + (cmd === 'head' ? L.slice(0, k) : L.slice(-k)).join('\n'));
      }
      case 'wc': {
        const { text, err } = this.read(rest, stdin, 'wc'), L = this.lines(text).length, W = text.split(/\s+/).filter(Boolean).length, C = text.length;
        const parts = []; if (f.has('l')) parts.push(L); if (f.has('w')) parts.push(W); if (f.has('c')) parts.push(C);
        return ok(err + (parts.length ? parts : [L, W, C]).join(' ') + (rest.length ? ' ' + rest.join(' ') : ''));
      }
      case 'grep': {
        if (!rest.length) return ok('Usage: grep [-i] [-v] [-c] [-n] [-r] pattern [file...]');
        let re; try { re = new RegExp(rest[0], f.has('i') ? 'i' : ''); } catch { return ok(`grep: invalid pattern: ${rest[0]}`); }
        let files = rest.slice(1), res = [];
        const scan = (name, text, many) => { let hits = 0; this.lines(text).forEach((l, i) => { if (re.test(l) !== f.has('v')) { hits++; if (!f.has('c')) res.push((many ? name + ':' : '') + (f.has('n') ? (i + 1) + ':' : '') + l); } }); if (f.has('c')) res.push((many ? name + ':' : '') + hits); };
        if (!files.length && f.has('r')) files = ['.'];
        if (!files.length) { scan('(stdin)', stdin ?? '', false); return ok(res.join('\n')); }
        const many = files.length > 1 || f.has('r'), visit = (p, shown) => { const n = this.node(p); if (!n) { res.push(`grep: ${p}: No such file or directory`); return; } if (n.t === 'd') { if (!f.has('r')) { res.push(`grep: ${p}: Is a directory`); return; } for (const k of Object.keys(n.kids).sort()) visit(p.replace(/\/$/, '') + '/' + k, shown); return; } scan(shown ?? p, n.data, many); };
        files.forEach(p => visit(p));
        return ok(res.join('\n'));
      }
      case 'sort': { const { text, err } = this.read(rest, stdin, 'sort'); let L = this.lines(text).sort(f.has('n') ? (x, y) => parseFloat(x) - parseFloat(y) : (x, y) => x < y ? -1 : x > y ? 1 : 0); if (f.has('r')) L.reverse(); return ok(err + L.join('\n')); }
      case 'uniq': { const { text, err } = this.read(rest, stdin, 'uniq'), out = []; for (const l of this.lines(text)) { if (out.length && out[out.length - 1][0] === l) out[out.length - 1][1]++; else out.push([l, 1]); } return ok(err + out.map(([l, n]) => f.has('c') ? `${String(n).padStart(7)} ${l}` : l).join('\n')); }
      case 'tr': {
        if (f.has('d') && rest.length >= 1) { const set = expandSet(rest[0]); return { out: (stdin ?? '').split('').filter(c => !set.includes(c)).join('') }; }
        if (rest.length < 2) return ok('Usage: tr \'set1\' \'set2\'  (for example tr \'a-z\' \'A-Z\')');
        const s1 = expandSet(rest[0]), s2 = expandSet(rest[1]); if (!s2) return ok('tr: second set is empty');
        return { out: (stdin ?? '').split('').map(c => { const i = s1.indexOf(c); return i < 0 ? c : s2[Math.min(i, s2.length - 1)]; }).join('') };
      }
      case 'base64': {
        const { text, err } = this.read(rest, stdin, 'base64'); if (err) return ok(err);
        try { return ok(f.has('d') ? atob(text.trim()) : b64(text)); } catch { return ok('base64: invalid input'); }
      }
      case 'sha256sum': {
        const { text, err } = this.read(rest, stdin, 'sha256sum'); if (err) return ok(err);
        const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u8(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
        return ok(`${h}  ${rest[0] ?? '-'}`);
      }
      case 'find': {
        const start = rest[0] && !rest[0].startsWith('-') ? rest[0] : '.', i = a.indexOf('-name'), pat = i >= 0 ? globRe(a[i + 1] || '*') : null, ty = a.includes('-type') ? a[a.indexOf('-type') + 1] : null;
        const n0 = this.node(start); if (!n0) return ok(`find: '${start}': No such file or directory`);
        const res = [], base = start.replace(/\/$/, '') || '/';
        const go = (n, p, name) => { if ((!pat || pat.test(name)) && (!ty || (ty === 'd') === (n.t === 'd'))) res.push(p); if (n.t === 'd') for (const k of Object.keys(n.kids).sort()) go(n.kids[k], (p === '/' ? '' : p) + '/' + k, k); };
        go(n0, base, base.split('/').pop() || '/');
        return ok(res.join('\n'));
      }
      case 'chmod': {
        const [m, ...files] = rest; if (!m || !files.length) return ok('Usage: chmod <mode> <file>   (for example chmod +x script.sh, or chmod 754 file)');
        let out = '';
        for (const p of files) {
          const n = this.node(p); if (!n) { out += `chmod: cannot access '${p}': No such file or directory\n`; continue; }
          if (/^[0-7]{3}$/.test(m)) n.mode = parseInt(m, 8);
          else { const x = m.match(/^([ugoa]*)([+-])([rwx]+)$/); if (!x) return ok(`chmod: invalid mode: '${m}'`); const who = x[1] || 'a', bits = [...x[3]].reduce((s, c) => s | { r: 4, w: 2, x: 1 }[c], 0); let mask = 0; if (who.includes('u') || who.includes('a')) mask |= bits << 6; if (who.includes('g') || who.includes('a')) mask |= bits << 3; if (who.includes('o') || who.includes('a')) mask |= bits; n.mode = x[2] === '+' ? n.mode | mask : n.mode & ~mask; }
        }
        return ok(out);
      }
      case 'mkdir': { let out = ''; for (const p of rest) { const { dir, name } = this.parent(p); if (f.has('p')) { let n = this.root; for (const x of this.resolve(p).split('/').filter(Boolean)) { if (!n.kids[x]) n.kids[x] = { t: 'd', mode: 0o755, kids: {} }; n = n.kids[x]; } continue; } if (!dir || dir.t !== 'd') out += `mkdir: cannot create directory '${p}': No such file or directory\n`; else if (dir.kids[name]) out += `mkdir: cannot create directory '${p}': File exists\n`; else dir.kids[name] = { t: 'd', mode: 0o755, kids: {} }; } return ok(out); }
      case 'touch': { let out = ''; for (const p of rest) { const { dir, name } = this.parent(p); if (!dir || dir.t !== 'd') out += `touch: cannot touch '${p}': No such file or directory\n`; else if (!dir.kids[name]) dir.kids[name] = { t: 'f', mode: 0o644, data: '' }; } return ok(out); }
      case 'rm': { let out = ''; for (const p of rest) { const r = this.resolve(p); if (r === '/' || r === HOME || r === '/home') { out += `rm: refusing to remove '${p}': this practice lab keeps its home folder\n`; continue; } const { dir, name } = this.parent(p), n = dir?.kids?.[name]; if (!n) out += `rm: cannot remove '${p}': No such file or directory\n`; else if (n.t === 'd' && !f.has('r')) out += `rm: cannot remove '${p}': Is a directory (use rm -r)\n`; else delete dir.kids[name]; } return ok(out); }
      case 'cp': case 'mv': {
        if (rest.length < 2) return ok(`Usage: ${cmd} <from> <to>`);
        const n = this.node(rest[0]); if (!n) return ok(`${cmd}: cannot stat '${rest[0]}': No such file or directory`);
        let to = rest[1]; const tn = this.node(to); if (tn?.t === 'd') to = to.replace(/\/$/, '') + '/' + rest[0].split('/').pop();
        const { dir, name } = this.parent(to); if (!dir || dir.t !== 'd') return ok(`${cmd}: cannot create '${rest[1]}': No such file or directory`);
        dir.kids[name] = n.t === 'd' ? JSON.parse(JSON.stringify(n)) : { ...n };
        if (cmd === 'mv') { const s = this.parent(rest[0]); delete s.dir.kids[s.name]; }
        return ok('');
      }
      case 'ip': return ok(rest[0] === 'addr' || rest[0] === 'a' ? '1: lo: <LOOPBACK,UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500\n    inet 10.0.0.2/24 brd 10.0.0.255 scope global eth0' : 'Usage: ip addr');
      case 'nslookup': { const h = rest[0]; if (!h) return ok('Usage: nslookup <name>'); const ip = HOSTS[h]; return ok(ip ? `Server:   10.0.0.1\n\nName:     ${h}\nAddress:  ${ip}` : `** server can't find ${h}: NXDOMAIN\n(this practice lab only knows lab.local)`); }
      case 'ping': {
        const h = rest.filter(x => !/^\d+$/.test(x))[0], c = a.includes('-c') ? Math.min(10, +a[a.indexOf('-c') + 1] || 4) : 4;
        if (!h) return ok('Usage: ping [-c N] <host>'); const ip = HOSTS[h]; if (!ip) return ok(`ping: ${h}: Name or service not known\n(this practice lab only knows lab.local)`);
        const lines = [`PING ${h} (${ip}) 56(84) bytes of data.`]; for (let i = 1; i <= c; i++) lines.push(`64 bytes from ${ip}: icmp_seq=${i} ttl=64 time=${(0.3 + i * 0.07).toFixed(2)} ms`);
        lines.push('', `--- ${h} ping statistics ---`, `${c} packets transmitted, ${c} received, 0% packet loss`); return ok(lines.join('\n'));
      }
      case 'nmap': {
        const h = rest[0]; if (!h) return ok('Usage: nmap <host>   (only scan machines you own or may test)');
        if (HOSTS[h] !== '10.0.0.5') return ok(`Note: Host seems down. This practice terminal only simulates the lab server (lab.local, 10.0.0.5).\nIn real life, only scan machines you own or have written permission to scan.`);
        return ok('Starting Nmap (simulated)\nNmap scan report for lab.local (10.0.0.5)\nHost is up (0.00031s latency).\nNot shown: 997 closed ports\nPORT     STATE SERVICE\n22/tcp   open  ssh\n80/tcp   open  http\n3306/tcp open  mysql\n\nNmap done: 1 IP address (1 host up) scanned in 0.12 seconds');
      }
      default: return ok(`bash: ${cmd}: command not found. Type help to see what is available here.`);
    }
  }
  async run2(l) { const r = await this.run(l); this.hist.pop(); return r.out ? r.out + '\n' : ''; }

  // Tab completion for the last word on the line: commands first, then file and folder names.
  complete(line) {
    const m = line.match(/^(.*?)(\S*)$/), head = m[1], word = m[2], first = !head.trim();
    let opts;
    if (first && !word.includes('/')) opts = Object.keys(MAN).concat(['help', 'man', 'whoami', 'id', 'hostname', 'date', 'uname']);
    else {
      const slash = word.lastIndexOf('/'), dirp = slash >= 0 ? word.slice(0, slash + 1) : '', d = this.node(dirp || '.');
      opts = d?.t === 'd' ? Object.entries(d.kids).map(([k, v]) => dirp + k + (v.t === 'd' ? '/' : '')) : [];
    }
    const hits = [...new Set(opts)].filter(o => o.startsWith(word) && (word.startsWith('.') || !o.split('/').pop().startsWith('.') || o.split('/').pop() === '')).sort();
    return { head, word, hits };
  }
}

// ---------- the missions ----------
const has = (ctx, re) => re.test(ctx.cmd);
export const MISSIONS = [
  { id: 'pwd', title: 'Where am I?', story: 'Every terminal session starts inside some folder. Before you do anything else, find out which one.', goal: 'Print the folder you are in.', hint: 'The command is pwd (print working directory).', why: 'pwd tells you where you are. You will use it constantly, because commands act on the folder you are in.', check: c => has(c, /^\s*pwd\b/) },
  { id: 'ls', title: 'What is here?', story: 'Now list the files in this folder.', goal: 'List the files in the current folder.', hint: 'Type ls and press Enter.', why: 'ls lists a folder. Add a path to list somewhere else, like ls logs.', check: c => has(c, /^\s*ls\b/) && c.out.includes('welcome.txt') },
  { id: 'hidden', title: 'Hidden files', story: 'Files whose names start with a dot are hidden. They are not secret, just out of the way. Something is hiding in your home folder.', goal: 'Show hidden files and spot the one that is hiding.', hint: 'ls has a flag for "all": ls -a', why: 'A leading dot hides a file from plain ls. Settings files live this way. -a shows everything.', check: c => has(c, /^\s*ls\s+-\w*a/) && c.out.includes('.secret') },
  { id: 'cat', title: 'Read it', story: 'Found it. Now read what is inside the hidden file.', goal: 'Print the contents of .secret.', hint: 'cat prints a file: cat .secret', why: 'cat prints a file. For a long file, use head, tail or less instead so it does not flood the screen.', check: c => c.out.includes('FLAG{dot_files') },
  { id: 'grep', title: 'Find the needle', story: 'logs/auth.log is a record of every login attempt on the server. Almost all of them failed. One line says someone logged in successfully.', goal: 'Use grep to print the line that says Accepted password.', hint: 'grep "Accepted password" logs/auth.log', why: 'grep searches text for a pattern. It is the main tool for digging through logs, and it is how defenders spot attacks.', check: c => has(c, /grep/) && c.out.includes('Accepted password') && c.out.split('\n').length < 5 },
  { id: 'pipe', title: 'Count the 404s', story: 'logs/access.log records every request to a web server. A 404 means "page not found". Lots of 404s can mean someone is hunting for pages that should not be there.', goal: 'How many requests got a 404? Check your answer by typing: answer <number>', hint: 'Chain commands with pipes: cat logs/access.log | grep 404 | wc -l', why: 'The pipe | feeds one command into the next. Small tools plus pipes answer big questions quickly.', answer: sh => String(sh.lab.count404) },
  { id: 'redirect', title: 'Save your work', story: 'Make a file called failed.txt that holds every failed login from logs/auth.log. The > symbol sends output to a file instead of the screen.', goal: 'Create failed.txt containing the Failed password lines.', hint: 'grep "Failed password" logs/auth.log > failed.txt', why: '> writes output to a file (and replaces it). >> adds to the end instead.', check: (c, sh) => { const n = sh.node('failed.txt'); return !!n && n.t === 'f' && n.data.includes('Failed password') && !n.data.includes('Accepted'); } },
  { id: 'chmod', title: 'Make it run', story: 'projects/hello.sh is a small script. Try to run it with ./projects/hello.sh. It will refuse, because it does not have permission to run yet. Fix that and run it again.', goal: 'Run the script successfully.', hint: 'chmod +x projects/hello.sh   then   ./projects/hello.sh', why: 'Files need the x (execute) permission to run. chmod +x adds it. This is why downloaded scripts do not run by themselves.', check: c => c.out.includes('FLAG{scripts_need_x') },
  { id: 'find', title: 'Where did I put that?', story: 'Somewhere under your home folder there is a file called flag.txt. You do not remember where. Look for it, then read it.', goal: 'Find flag.txt and print what is inside.', hint: 'find ~ -name flag.txt   then   cat the path it prints', why: 'find searches by name, type and more. * works as a wildcard, like find . -name "*.txt".', check: c => c.out.includes('FLAG{find_searches') },
  { id: 'base64', title: 'Not a secret', story: 'downloads/mystery.b64 looks like gibberish. It is base64, a way of writing data as plain text. It is not encryption, and anyone can reverse it.', goal: 'Decode the file and read the message.', hint: 'cat downloads/mystery.b64 | base64 -d', why: 'Base64 only changes how data is written. Never use it to hide a password.', check: c => c.out.includes('FLAG{base64_is_encoding') },
  { id: 'caesar', title: 'An old cipher', story: 'downloads/cipher.txt was written with a Caesar cipher: every letter moved three places along the alphabet. You can undo it by moving each letter back three, which tr can do with ranges.', goal: 'Decode the message.', hint: "cat downloads/cipher.txt | tr 'D-ZA-C' 'A-Z'", why: "tr swaps characters one set for another. 'D-ZA-C' to 'A-Z' maps D to A, E to B, and so on. With only 25 possible shifts, a Caesar cipher falls in seconds.", check: c => c.out.includes('THE KEY IS UNDER THE MAT') },
  { id: 'hash', title: 'A fingerprint', story: 'A hash is a one-way fingerprint of some data. Work out the SHA-256 hash of the word hunter2. The -n on echo leaves off the newline, which would change the hash.', goal: 'Print the SHA-256 hash of hunter2.', hint: 'echo -n hunter2 | sha256sum', why: 'The same input always gives the same hash and you cannot run it backwards. Change one letter and everything changes. This is how sites check passwords without storing them.', check: c => c.out.includes('f52fbd32b2b3b86ff88ef6c490628285f482af15ddcb29541f94bcf526a3f6c7') },
  { id: 'dns', title: 'Name to number', story: 'The lab has a practice server called lab.local. Computers talk to numbers, not names, so DNS turns one into the other.', goal: 'What is the IP address of lab.local? Check with: answer <ip address>', hint: 'nslookup lab.local', why: 'DNS is the internet\'s phone book. Attackers and defenders both start by mapping names to addresses.', answer: () => '10.0.0.5' },
  { id: 'nmap', title: 'Scan the lab server', story: 'You have permission to test the lab server, because it is a pretend machine made for this. Scan it to see which doors (ports) are open. In real life you would only ever do this to machines you own or have written permission to test.', goal: 'Which port is the database (MySQL) listening on? Check with: answer <port>', hint: 'nmap lab.local', why: 'Every open port is a door. Scanning your own systems shows you what an attacker would see, so you can close what you do not need. A database open to the whole network is a classic mistake.', answer: () => '3306' },
];
export const checkMission = async (m, ctx, sh) => !!m.check?.(ctx, sh);
export const checkAnswer = (m, text, sh) => !!m.answer && String(text).trim().toLowerCase() === String(m.answer(sh)).toLowerCase();
