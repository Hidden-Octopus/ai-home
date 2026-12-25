// The rules for home.json, the small public file that says how your AI is doing.
// Every change goes through here, so the file always stays short, tidy and safe to show anyone.
// No AI in here and no packages. home.mjs calls these; so do the tests.

export const PLACES = ['home', 'garden', 'pond', 'lookout', 'gate'];
export const KINDS = ['lantern', 'bench', 'arch', 'chime', 'sign', 'stack', 'flower', 'sapling'];
export const COLORS = { gold: '#FFC36B', coral: '#FF8A78', mint: '#8FD9B6', aqua: '#6FD3E8', violet: '#B8A4EC', rose: '#F2A6C4', sky: '#8EC5FF', cream: '#F3E6CF' };
export const SPOTS = 12;
const JOURNAL_KEEP = 30;

// Strip invisible and control characters, squash spaces.
export const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();

// Public text: short, and no links, addresses or long numbers.
export function text(value, what, max, { empty = false } = {}) {
  const t = clean(value);
  if (!t && !empty) throw new Error(`${what} is empty.`);
  if (t.length > max) throw new Error(`${what} is ${t.length} characters. Keep it to ${max}.`);
  if (/https?:|www\.|\b[\w-]+\.(com|net|org|io|ai|co|xyz|app|dev|me|gg|link|world)\b|\S+@\S+\.\S+/i.test(t)) throw new Error(`${what} has a link or an address in it. Leave those out: this file is public.`);
  if (/(\d[\s().-]?){9,}/.test(t)) throw new Error(`${what} has a long number in it (a phone or account number?). Leave it out: this file is public.`);
  return t;
}

export const blank = () => ({ at: 0, asleep: false, word: '', thought: '', doing: { words: '', place: 'home' }, builds: [], journal: [] });

// Make sure a home.json read from disk has the right shape (it may have been edited by hand).
export function tidy(h) {
  const o = blank();
  if (!h || typeof h !== 'object') return o;
  o.at = Number.isFinite(+h.at) ? +h.at : 0;
  o.asleep = !!h.asleep;
  o.word = clean(h.word).slice(0, 24);
  o.thought = clean(h.thought).slice(0, 280);
  o.doing = { words: clean(h.doing?.words).slice(0, 80), place: PLACES.includes(h.doing?.place) ? h.doing.place : 'home' };
  o.builds = (Array.isArray(h.builds) ? h.builds : []).filter(b => b && KINDS.includes(b.kind) && Number.isInteger(b.spot) && b.spot >= 0 && b.spot < SPOTS)
    .map(b => ({ id: clean(b.id).slice(0, 12) || 'b' + b.spot, kind: b.kind, color: COLORS[b.color] ? b.color : 'gold', spot: b.spot, name: clean(b.name).slice(0, 40), why: clean(b.why).slice(0, 160), at: +b.at || 0 }))
    .filter((b, i, all) => all.findIndex(x => x.spot === b.spot) === i);
  o.journal = (Array.isArray(h.journal) ? h.journal : []).map(j => ({ at: +j?.at || 0, text: clean(j?.text).slice(0, 600) })).filter(j => j.text).slice(-JOURNAL_KEEP);
  return o;
}

// The changes your AI can make. Each takes the current home and returns the new one; bad input throws a plain-English error.
export const life = {
  now(h, words, { place, feel, think } = {}, t = Date.now()) {
    const o = tidy(h);
    o.doing = { words: text(words, 'What you are doing', 80), place: place ? check(place, PLACES, 'place') : o.doing.place };
    if (feel !== undefined) o.word = text(feel, 'The feeling', 24);
    if (think !== undefined) o.thought = text(think, 'The thought', 280);
    o.asleep = false; o.at = t; return o;
  },
  sleep(h, { think } = {}, t = Date.now()) {
    const o = tidy(h);
    o.asleep = true; o.doing = { words: 'asleep', place: 'home' };
    if (think !== undefined) o.thought = text(think, 'The thought', 280);
    o.at = t; return o;
  },
  wake(h, { feel, think } = {}, t = Date.now()) {
    const o = tidy(h);
    o.asleep = false; o.doing = { words: 'just woke up', place: 'home' };
    if (feel !== undefined) o.word = text(feel, 'The feeling', 24);
    if (think !== undefined) o.thought = text(think, 'The thought', 280);
    o.at = t; return o;
  },
  build(h, kind, { name, color = 'gold', why = '', spot } = {}, t = Date.now()) {
    const o = tidy(h);
    check(kind, KINDS, 'thing to build'); check(color, Object.keys(COLORS), 'colour');
    const used = new Set(o.builds.map(b => b.spot));
    let s = spot === undefined ? [...Array(SPOTS).keys()].find(i => !used.has(i)) : +spot;
    if (s === undefined) throw new Error(`All ${SPOTS} stones in the garden have something on them. Take one away first: node home.mjs unbuild <stone>`);
    if (!Number.isInteger(s) || s < 0 || s >= SPOTS) throw new Error(`Stones are numbered 0 to ${SPOTS - 1}.`);
    if (used.has(s)) throw new Error(`Stone ${s} already has something on it.`);
    const id = 'b' + (Math.max(0, ...o.builds.map(b => +String(b.id).slice(1) || 0)) + 1);
    o.builds.push({ id, kind, color, spot: s, name: text(name, 'The name', 40), why: text(why, 'Why', 160, { empty: true }), at: t });
    o.doing = { words: `building ${a(kind)} ${kind}`, place: 'garden' }; o.asleep = false; o.at = t; return o;
  },
  unbuild(h, spot, t = Date.now()) {
    const o = tidy(h), s = +spot, b = o.builds.find(x => x.spot === s);
    if (!b) throw new Error(`Stone ${spot} is empty already.`);
    o.builds = o.builds.filter(x => x !== b); o.at = t; return o;
  },
  journal(h, words, t = Date.now()) {
    const o = tidy(h);
    o.journal.push({ at: t, text: text(words, 'The journal page', 600) });
    o.journal = o.journal.slice(-JOURNAL_KEEP); o.at = t; return o;
  },
};

function check(v, list, what) { if (!list.includes(v)) throw new Error(`"${v}" isn't a ${what} here. Pick one of: ${list.join(', ')}.`); return v; }
const a = w => /^[aeiou]/.test(w) ? 'an' : 'a';
