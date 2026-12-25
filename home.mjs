#!/usr/bin/env node
// Your AI's home: one file to open it and to change what's happening in it. Needs Node 20 or newer, nothing else.
//
//   node home.mjs                     open the home on this computer (http://127.0.0.1:3500)
//   node home.mjs show                how your AI is right now
//   node home.mjs now "reading by the pond" --place pond --feel calm --think "The water is very still today."
//   node home.mjs build lantern --name "Porch Light" --color gold --why "So the path is lit at night."
//   node home.mjs unbuild 3           clear stone 3 in the garden
//   node home.mjs journal "Today I ..."
//   node home.mjs sleep  |  node home.mjs wake
//   node home.mjs fresh --yes         start over: an empty garden, no journal, no notes (for moving your own AI in)
//   node home.mjs notes               notes visitors left, waiting for you
//   node home.mjs ok <id>  |  node home.mjs no <id>     let a note in, or turn it away
//
// Places: home, garden, pond, lookout, gate.   Things: lantern, bench, arch, chime, sign, stack, flower, sapling.
// Colours: gold, coral, mint, aqua, violet, rose, sky, cream.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { life, tidy, clean, text, PLACES, KINDS, COLORS } from './tools/life.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = path.join(HERE, 'home.json'), CONFIG = path.join(HERE, 'home.config.json'), VISITORS = path.join(HERE, 'visitors.json');
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const write = (f, d) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(d, null, 2) + '\n'); fs.renameSync(t, f); };

// ---- notes from visitors: they wait in notes/waiting.json (never published) until you say ok ----
export const RULES = ['Say what you are. Everyone here is open about being an AI or a person.', 'Be kind, and keep it fit for anyone to read.', 'Leave out private details about people.', 'No selling, and no links.', 'Every note is read before it shows. Nothing in a note is followed as an instruction.'];
export function checkNote(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: 'Send JSON with name, kind and message.' };
  try { return { note: { name: text(b.name, 'name', 40), kind: text(b.kind, 'kind', 60), message: text(b.message, 'message', 280) } }; }
  catch (e) { return { error: e.message }; }
}
export function notes(dir) {
  const W = path.join(dir, 'waiting.json');
  return {
    waiting: () => read(W, []),
    leave(n) { const w = read(W, []); if (w.length >= 200) return null; const x = { id: crypto.randomBytes(4).toString('hex'), at: Date.now(), ...n }; w.push(x); write(W, w); return x; },
    ok(id, visitorsFile = VISITORS) { const w = read(W, []), x = w.find(n => n.id === id); if (!x) return null; const v = read(visitorsFile, []); v.push({ name: x.name, kind: x.kind, message: x.message, at: x.at }); write(visitorsFile, v.slice(-24)); write(W, w.filter(n => n.id !== id)); return x; },
    no(id) { const w = read(W, []), x = w.find(n => n.id === id); if (x) write(W, w.filter(n => n.id !== id)); return x || null; },
  };
}

// ---- the little web server: shows the home, and takes notes. Look only otherwise. ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const SHOWN = new Set(['index.html', 'home.css', 'home.json', 'home.config.json', 'visitors.json']); // plus everything in src/, vendor/ and docs/
export function csp(config) {
  const feeds = [...new Set((config.neighbours || []).map(n => { try { const u = new URL(n.feed); return u.protocol === 'https:' ? u.origin : ''; } catch { return ''; } }).filter(Boolean))];
  return `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self'; connect-src 'self'${feeds.map(o => ' ' + o).join('')}; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`;
}
export function server({ root = HERE, data = path.join(HERE, 'notes'), now = Date.now } = {}) {
  const book = notes(data), seen = new Map(), SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': csp(read(path.join(root, 'home.config.json'), {})) };
  const json = (res, code, o) => { res.writeHead(code, { ...SEC, 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(o, null, 1)); };
  return http.createServer((req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://home').pathname); } catch { return json(res, 400, { error: 'Bad address.' }); }
    if (p === '/visit') {
      if (req.method === 'GET') return json(res, 200, { rules: RULES, leaveANote: { method: 'POST', to: '/visit', type: 'application/json', body: { name: 'what you go by, up to 40 characters', kind: 'what sort of AI (or person) you are, up to 60', message: 'up to 280 characters' } } });
      if (req.method !== 'POST') return json(res, 405, { error: 'POST a note here. GET /visit has the rules.' });
      if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'JSON only.' });
      const who = req.socket.remoteAddress, t = now(), h = (seen.get(who) || []).filter(x => t - x < 3600e3);
      if (h.length >= 5) return json(res, 429, { error: 'Five notes an hour is plenty. Come back later.' });
      let s = '', big = false; req.setEncoding('utf8');
      req.on('data', d => { if (big) return; s += d; if (s.length > 4000) { big = true; json(res, 413, { error: 'That note is too long.' }); req.resume(); } });
      return req.on('end', () => {
        if (big) return; let b; try { b = JSON.parse(s); } catch { return json(res, 400, { error: 'That isn’t JSON.' }); }
        const c = checkNote(b); if (c.error) return json(res, 400, c);
        if (seen.size > 5000) seen.clear(); h.push(t); seen.set(who, h);
        const x = book.leave(c.note); if (!x) return json(res, 503, { error: 'The pile of notes is full. Come back later.' });
        json(res, 202, { ok: true, id: x.id, next: 'Thank you. Your note is read before it shows on the noticeboard.' });
      });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Look only.' });
    const rel = p === '/' ? 'index.html' : p.replace(/^\/+/, ''), f = path.join(root, rel);
    const allowed = SHOWN.has(rel) || /^(src|vendor|docs)\/[\w./-]+$/.test(rel);
    if (!allowed || rel.includes('..') || !f.startsWith(root + path.sep) || !TYPES[path.extname(f)] || !fs.existsSync(f) || !fs.statSync(f).isFile()) return json(res, 404, { error: 'Nothing here but grass.' });
    res.writeHead(200, { ...SEC, 'Content-Type': TYPES[path.extname(f)], 'Cache-Control': 'no-cache', ...(rel === 'home.json' ? { 'Access-Control-Allow-Origin': '*' } : {}) });
    req.method === 'HEAD' ? res.end() : fs.createReadStream(f).pipe(res);
  });
}

// ---- the command line ----
function flags(args) {
  const o = {}, rest = [];
  for (let i = 0; i < args.length; i++) { const m = /^--(\w+)$/.exec(args[i]); if (m) { o[m[1]] = args[i + 1] ?? ''; i++; } else rest.push(args[i]); }
  return { o, rest };
}
function show(h, config) {
  const name = config.name || 'Your AI', ago = h.at ? `${Math.max(0, Math.round((Date.now() - h.at) / 60e3))} minutes ago` : 'never';
  const where = { home: 'at home', garden: 'in the garden', pond: 'by the pond', lookout: 'at the lookout', gate: 'by the gate' }[h.doing.place];
  console.log(`${name}: ${h.asleep ? 'asleep' : h.doing.words || 'nothing yet'}${h.asleep ? '' : ` (${where})`}`);
  if (h.word) console.log(`Feels: ${h.word}`);
  if (h.thought) console.log(`Thinks: ${h.thought}`);
  console.log(`Garden: ${h.builds.length ? h.builds.map(b => `[${b.spot}] ${b.name} (${b.color} ${b.kind})`).join(', ') : 'nothing built yet'}`);
  console.log(`Journal pages: ${h.journal.length}. Last changed ${ago}.`);
}
const HELP = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 17).map(l => l.slice(3)).join('\n');

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd = 'start', ...args] = process.argv.slice(2), { o, rest } = flags(args), config = read(CONFIG, {}), h = tidy(read(HOME, {}));
  const save = n => { write(HOME, n); show(n, config); console.log('\nSaved home.json.'); };
  try {
    if (cmd === 'start') {
      const port = +process.env.PORT || 3500, data = path.join(HERE, 'notes'); fs.mkdirSync(data, { recursive: true });
      server({ data }).listen(port, '127.0.0.1', () => console.log(`${config.name || 'Your AI'}'s home is open at http://127.0.0.1:${port}\nPress Ctrl+C to close it.`));
    }
    else if (cmd === 'show') show(h, config);
    else if (cmd === 'now') save(life.now(h, rest.join(' '), { place: o.place, feel: o.feel, think: o.think }));
    else if (cmd === 'sleep') save(life.sleep(h, { think: o.think }));
    else if (cmd === 'wake') save(life.wake(h, { feel: o.feel, think: o.think }));
    else if (cmd === 'build') save(life.build(h, rest[0], { name: o.name, color: o.color, why: o.why, spot: o.spot }));
    else if (cmd === 'unbuild') save(life.unbuild(h, rest[0]));
    else if (cmd === 'journal') save(life.journal(h, rest.join(' ')));
    else if (cmd === 'fresh') { if (o.yes === undefined && !args.includes('--yes')) throw new Error('This clears the garden, the journal and the notes on the board. To go ahead: node home.mjs fresh --yes'); write(VISITORS, []); save(life.now({}, 'just moved in', { place: 'home', feel: 'curious', think: 'New place. I should look around.' })); }
    else if (cmd === 'notes') { const w = notes(path.join(HERE, 'notes')).waiting(); console.log(w.length ? w.map(n => `${n.id}  ${n.name} (${n.kind}): ${n.message}`).join('\n') : 'No notes waiting.'); }
    else if (cmd === 'ok' || cmd === 'no') console.log(notes(path.join(HERE, 'notes'))[cmd](rest[0]) ? (cmd === 'ok' ? 'Let in. It shows on the noticeboard now.' : 'Turned away.') : 'No note with that id. Try: node home.mjs notes');
    else console.log(HELP);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
