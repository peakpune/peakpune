import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as api from '../functions/_lib/biryani.js';

// D1-shaped adapter over real SQLite so the production SQL is what runs.
function makeDB() {
  const db = new DatabaseSync(':memory:');
  for (const f of ['0001_plans.sql', '0006_biryani_rsvp.sql']) db.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: (sql) => stmt(sql), raw: db };
}
const NOW = new Date('2026-12-10T09:00:00Z');
const mkEnv = (extra = {}) => ({ DB: makeDB(), ADMIN_PASSPHRASE: 'correct horse battery staple', ...extra });
const post = (body, { ip = '1.1.1.1', headers = {} } = {}) => new Request('https://peakpune.com/api/biryani', {
  method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, ...headers }, body: JSON.stringify(body),
});
const get = (headers = {}) => new Request('https://peakpune.com/api/biryani', { headers });
const del = (qs, headers = {}) => new Request('https://peakpune.com/api/biryani' + qs, { method: 'DELETE', headers });
const add = (env, body, o) => api.addRsvp(post(body, o), env, NOW);
const read = async (env) => (await api.getRsvps(get(), env)).json();

test('empty list reads as zero plates and zero rupees', async () => {
  const env = mkEnv();
  const d = await read(env);
  assert.deepEqual(d, { veg: 0, nonveg: 0, plates: 0, people: 0, cost: 0, entries: [] });
});

test('plates are counted per kind and priced at making cost', async () => {
  const env = mkEnv();
  const r = await add(env, { name: 'Sujay', veg: 2, nonveg: 1 });
  assert.equal(r.status, 200);
  const d = await read(env);
  assert.equal(d.veg, 2);
  assert.equal(d.nonveg, 1);
  assert.equal(d.plates, 3);
  assert.equal(d.people, 1);
  assert.equal(d.cost, 2 * 101 + 1 * 151);
  assert.deepEqual(d.entries.map((e) => [e.name, e.veg, e.nonveg]), [['Sujay', 2, 1]]);
});

test('several entries add up', async () => {
  const env = mkEnv();
  await add(env, { name: 'A', veg: 1, nonveg: 0 }, { ip: '1.1.1.1' });
  await add(env, { name: 'B', veg: 0, nonveg: 4 }, { ip: '2.2.2.2' });
  await add(env, { name: 'C', veg: 3, nonveg: 2 }, { ip: '3.3.3.3' });
  const d = await read(env);
  assert.deepEqual([d.veg, d.nonveg, d.plates, d.people], [4, 6, 10, 3]);
  assert.equal(d.cost, 4 * 101 + 6 * 151);
});

test('the public list never exposes the removal secret or the ip hash', async () => {
  const env = mkEnv();
  await add(env, { name: 'A', veg: 1, nonveg: 0 });
  const text = await (await api.getRsvps(get(), env)).text();
  assert.doesNotMatch(text, /secret|ip_hash|1\.1\.1\.1/);
});

test('a name is required and plates are whole numbers in range', async () => {
  const env = mkEnv();
  assert.equal((await add(env, { name: '   ', veg: 1, nonveg: 0 })).status, 400);
  assert.equal((await add(env, { name: 'A', veg: 0, nonveg: 0 })).status, 400);
  assert.equal((await add(env, { name: 'A', veg: 41, nonveg: 0 })).status, 400);
  assert.equal((await add(env, { name: 'A', veg: 1.5, nonveg: 0 })).status, 400);
  assert.equal((await add(env, { name: 'A', veg: -1, nonveg: 0 })).status, 400);
  assert.equal((await read(env)).people, 0);
});

test('a long name is trimmed to 40 characters, not rejected', async () => {
  const env = mkEnv();
  await add(env, { name: 'x'.repeat(80), veg: 1, nonveg: 0 });
  assert.equal((await read(env)).entries[0].name.length, 40);
});

test('honeypot: fake success, nothing stored', async () => {
  const env = mkEnv();
  const r = await add(env, { name: 'Bot', veg: 9, nonveg: 9, website: 'http://spam.example' });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
  assert.equal((await read(env)).people, 0);
});

test('cross-origin posts are refused', async () => {
  const env = mkEnv();
  const r = await add(env, { name: 'A', veg: 1, nonveg: 0 }, { headers: { origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
  assert.equal((await read(env)).people, 0);
});

test('one browser can remove its own entry with the secret it was given', async () => {
  const env = mkEnv();
  const body = await (await add(env, { name: 'A', veg: 2, nonveg: 2 })).json();
  assert.ok(body.id && body.secret);
  const wrong = await api.removeRsvp(del('?id=' + body.id + '&secret=nope'), env);
  assert.equal(wrong.status, 404);
  assert.equal((await read(env)).people, 1);
  const ok = await api.removeRsvp(del('?id=' + body.id + '&secret=' + body.secret), env);
  assert.equal(ok.status, 200);
  assert.equal((await read(env)).veg, 0);
  assert.equal((await read(env)).people, 0);
});

test('entries from one address are capped per hour', async () => {
  const env = mkEnv();
  let last = 0;
  for (let i = 0; i < 13; i++) last = (await add(env, { name: 'Same ' + i, veg: 1, nonveg: 0 })).status;
  assert.equal(last, 429);
  assert.equal((await read(env)).people, 12);
});
