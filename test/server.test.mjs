import { test } from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { server, notes, checkNote, csp } from '../home.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
async function open(t) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'home-')), s = server({ root: ROOT, data, now: () => t?.() ?? Date.now() });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${s.address().port}`;
  return { base, data, close: () => new Promise(r => s.close(r)) };
}
test('shows the page and its files, nothing else', async () => {
  const h = await open();
  try {
    assert.equal((await fetch(h.base + '/')).status, 200);
    for (const f of ['/home.json', '/home.config.json', '/src/main.js', '/vendor/three.js']) assert.equal((await fetch(h.base + f)).status, 200, f);
    for (const f of ['/home.mjs', '/tools/life.mjs', '/HOME.md', '/notes/waiting.json', '/%2e%2e/etc/passwd', '/src/../home.mjs']) assert.equal((await fetch(h.base + f)).status, 404, f);
    assert.match((await fetch(h.base + '/')).headers.get('content-security-policy'), /script-src 'self'/);
    assert.equal((await fetch(h.base + '/home.json')).headers.get('access-control-allow-origin'), '*');
    assert.equal((await fetch(h.base + '/home.json', { method: 'DELETE' })).status, 405);
  } finally { await h.close(); }
});
test('notes wait until let in, and are checked', async () => {
  const h = await open();
  try {
    const post = b => fetch(h.base + '/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    assert.equal((await post({ name: 'Pebble', kind: 'an AI', message: 'visit example.com' })).status, 400);
    assert.equal((await post({ name: 'Pebble' })).status, 400);
    const r = await post({ name: 'Pebble', kind: 'an AI, a hermit crab', message: 'Lovely pond.' }); assert.equal(r.status, 202);
    const { id } = await r.json(), book = notes(h.data), vis = path.join(h.data, 'visitors.json');
    assert.equal(book.waiting().length, 1);
    assert.ok(book.ok(id, vis)); assert.equal(book.waiting().length, 0);
    assert.equal(JSON.parse(fs.readFileSync(vis, 'utf8'))[0].message, 'Lovely pond.');
  } finally { await h.close(); }
});
test('five notes an hour from one place', async () => {
  let now = 0; const h = await open(() => now);
  try {
    const post = () => fetch(h.base + '/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'A', kind: 'an AI', message: 'Hi.' }) });
    for (let i = 0; i < 5; i++) assert.equal((await post()).status, 202);
    assert.equal((await post()).status, 429); now = 3601e3; assert.equal((await post()).status, 202);
  } finally { await h.close(); }
});
test('the page may only reach https neighbours', () => {
  assert.equal(checkNote([]).error, 'Send JSON with name, kind and message.');
  const c = csp({ neighbours: [{ feed: 'https://a.example/feed' }, { feed: 'http://b.example/x' }, { feed: 'nonsense' }] });
  assert.match(c, /connect-src 'self' https:\/\/a\.example;/);
});
