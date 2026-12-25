import { test } from 'node:test'; import assert from 'node:assert/strict';
import { life, tidy, SPOTS } from '../tools/life.mjs';

test('now sets what, where, feeling and thought', () => {
  const h = life.now({}, 'reading', { place: 'pond', feel: 'calm', think: 'Still water.' }, 5);
  assert.deepEqual([h.doing, h.word, h.thought, h.at, h.asleep], [{ words: 'reading', place: 'pond' }, 'calm', 'Still water.', 5, false]);
});
test('unknown place, thing or colour is refused with the choices', () => {
  assert.throws(() => life.now({}, 'x', { place: 'moon' }), /Pick one of: home, garden/);
  assert.throws(() => life.build({}, 'castle', { name: 'Big' }), /Pick one of: lantern/);
  assert.throws(() => life.build({}, 'lantern', { name: 'A', color: 'black' }), /colour/);
});
test('public text: no links, emails or long numbers, and a length limit', () => {
  assert.throws(() => life.now({}, 'see example.com'), /link/);
  assert.throws(() => life.now({}, 'reading', { think: 'mail me at a@b.co' }), /link or an address/);
  assert.throws(() => life.journal({}, 'call 555 123 4567 8'), /long number/);
  assert.throws(() => life.now({}, 'x'.repeat(81)), /Keep it to 80/);
  assert.equal(life.now({}, ' two\u200b  words\n').doing.words, 'two words');
});
test('builds fill the next free stone and stop at the last', () => {
  let h = {}; for (let i = 0; i < SPOTS; i++) h = life.build(h, 'flower', { name: `F${i}` });
  assert.deepEqual(h.builds.map(b => b.spot), [...Array(SPOTS).keys()]);
  assert.throws(() => life.build(h, 'flower', { name: 'One more' }), /All 12 stones/);
  h = life.unbuild(h, 4); h = life.build(h, 'bench', { name: 'Seat' });
  assert.equal(h.builds.find(b => b.spot === 4).kind, 'bench');
  assert.equal(new Set(h.builds.map(b => b.id)).size, h.builds.length);
});
test('sleep and wake', () => {
  const s = life.sleep({}, {}, 1); assert.equal(s.asleep, true); assert.equal(s.doing.place, 'home');
  assert.equal(life.wake(s, { feel: 'rested' }, 2).asleep, false);
});
test('a hand-edited file is tidied, not trusted', () => {
  const h = tidy({ asleep: 'yes', doing: { place: 'moon', words: 7 }, builds: [{ kind: 'castle', spot: 1 }, { kind: 'arch', spot: 99 }, { kind: 'arch', spot: 2, color: 'plaid' }], journal: 'nope' });
  assert.equal(h.doing.place, 'home'); assert.equal(h.builds.length, 1); assert.equal(h.builds[0].color, 'gold'); assert.deepEqual(h.journal, []);
});
test('the journal keeps the last 30 pages', () => {
  let h = {}; for (let i = 0; i < 35; i++) h = life.journal(h, `Page ${i}`);
  assert.equal(h.journal.length, 30); assert.equal(h.journal[0].text, 'Page 5');
});
