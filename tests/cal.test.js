import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as cal from '../functions/_lib/cal-api.js';
import { adminLogin } from '../functions/_lib/api.js';
import { validateMeetup, validateRsvp, isMapsLink, standing } from '../src/cal-submission.js';
import { FIX } from './fixtures-images.js';

const migration = readFileSync(new URL('../migrations/0008_meetups.sql', import.meta.url), 'utf8');
function makeDB(withMigration = true) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_plans.sql', import.meta.url), 'utf8'));
  if (withMigration) db.exec(migration);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: (sql) => stmt(sql), raw: db };
}
const NOW = new Date('2026-12-18T06:00:00Z'); // 11:30 IST
const PASS = 'owner-pass';
const PAGE = readFileSync(new URL('../public/cal/index.html', import.meta.url), 'utf8');
const mkEnv = (withMigration) => ({ DB: makeDB(withMigration), ADMIN_PASSPHRASE: PASS, ASSETS: { fetch: async () => new Response(PAGE) } });
const BASE = 'https://peakpune.test';
const req = (method, url, { body, token, ip = '1.1.1.1', headers = {} } = {}) => new Request(BASE + url, {
  method, headers: { 'cf-connecting-ip': ip, ...(body !== undefined && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...(token ? { 'x-cal-token': token } : {}), ...headers },
  body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
});
const MEET = { title: 'Sunday coffee', host: 'Asha', kind: 'Coffee', date: '2026-12-20', time: '09:30', place: 'Kalyani Nagar', maps: 'https://maps.app.goo.gl/abc123', description: 'Strong coffee.\n\nNew people welcome.', info: 'Bring cash', max: '', list: 'everyone', access: 'unlisted' };
async function create(env, over = {}, ip) { const r = await cal.createMeetup(req('POST', '/api/cal', { body: { ...MEET, ...over }, ip }), env, NOW); return { ...(await r.json()), status: r.status }; }
async function get(env, id, { token, q = '' } = {}) { const r = await cal.getMeetup(req('GET', `/api/cal/${id}${q}`, { token }), env, id, NOW); return { ...(await r.json()), status: r.status }; }
let clock = 0; // each answer comes a second after the last, as with real people: the waitlist order depends on it
async function answer(env, id, name, ans, { token, host, q = '', ip } = {}) { const r = await cal.rsvp(req('POST', `/api/cal/${id}/rsvp${q}`, { body: { name, answer: ans, token }, token: host, ip }), env, id, new Date(NOW.getTime() + ++clock * 1000)); return { ...(await r.json()), status: r.status }; }
async function hostDo(env, id, token, body) { const r = await cal.hostAction(req('POST', `/api/cal/${id}/host`, { body, token }), env, id, NOW); return { ...(await r.json()), status: r.status }; }
const page = async (env, id, q = '') => { const r = await cal.meetupPage(req('GET', `/cal/${id}${q}`), env, id, NOW); return { status: r.status, headers: r.headers, html: await r.text() }; };

test('validation: required fields, Google Maps links only, no contact details, sane dates and limits', () => {
  assert.ok(validateMeetup(MEET, { now: NOW }).ok);
  const err = (o) => validateMeetup({ ...MEET, ...o }, { now: NOW }).errors?.join(' ') ?? '';
  assert.match(err({ title: '' }), /name of the meetup required/);
  assert.match(err({ kind: 'Rave' }), /type invalid/);
  assert.match(err({ date: '2026-12-17' }), /in the past/);
  assert.match(err({ date: '2026-02-30' }), /date invalid/);
  assert.match(err({ date: '2028-01-01' }), /more than a year/);
  assert.match(err({ max: '1' }), /limit/);
  assert.match(err({ description: 'Call me on 98765 43210' }), /phone number/);
  assert.match(err({ host: 'asha@example.com' }), /phone number, email/);
  for (const bad of ['http://maps.app.goo.gl/x', 'https://evil.example/maps', 'https://goo.gl/xyz', 'https://user:pw@maps.app.goo.gl/x', 'javascript:alert(1)']) assert.equal(isMapsLink(bad), false, bad);
  for (const ok of ['https://maps.app.goo.gl/x', 'https://www.google.com/maps/place/x', 'https://goo.gl/maps/x', 'https://maps.google.com/?q=1']) assert.equal(isMapsLink(ok), true, ok);
  assert.equal(validateMeetup({ ...MEET, max: '' }, { now: NOW }).meetup.max, 0);
  assert.equal(validateMeetup({ ...MEET, description: 'a\r\n\r\n\r\n\r\nb' }, { now: NOW }).meetup.description, 'a\n\nb');
  assert.ok(validateRsvp({ name: 'Ravi', answer: 'maybe' }).ok);
  assert.match(validateRsvp({ name: 'Ravi', answer: 'perhaps' }).errors.join(), /pick yes, maybe or no/);
});

test('the waitlist is computed: yeses fill places in order and move up when someone drops out', () => {
  const r = (id, answer, yes_at) => ({ id, answer, yes_at, created_at: yes_at });
  const s = standing([r('a', 'yes', 1), r('b', 'yes', 2), r('c', 'yes', 3), r('d', 'maybe', 0)], 2);
  assert.deepEqual(s.counts, { yes: 2, waitlist: 1, maybe: 1, no: 0 });
  assert.equal(s.place.get('c'), 1);
  assert.equal(standing([r('a', 'no', 0), r('b', 'yes', 2), r('c', 'yes', 3)], 2).place.get('c'), 0);
  assert.deepEqual(standing([r('a', 'yes', 1)], 0).counts, { yes: 1, waitlist: 0, maybe: 0, no: 0 });
});

test('create, open and answer without an account; no secret or hash ever reaches the page data', async () => {
  const env = mkEnv();
  const m = await create(env);
  assert.equal(m.status, 200); assert.match(m.id, cal.ID_RE); assert.match(m.host, /^[0-9a-f]{32}$/); assert.equal(m.invite, '');
  const a = await answer(env, m.id, 'Ravi', 'yes');
  assert.equal(a.status, 200); assert.match(a.token, /^[0-9a-f]{32}$/);
  await answer(env, m.id, 'Meera', 'maybe', { ip: '2.2.2.2' });
  const v = await get(env, m.id);
  assert.equal(v.status, 200); assert.equal(v.role, 'visitor');
  assert.deepEqual(v.counts, { yes: 1, waitlist: 0, maybe: 1, no: 0 });
  assert.deepEqual(v.people.map((p) => [p.name, p.answer]), [['Ravi', 'yes'], ['Meera', 'maybe']]);
  const raw = JSON.stringify(v);
  assert.ok(!raw.includes(m.host) && !raw.includes(a.token));
  assert.doesNotMatch(raw, /[0-9a-f]{32}|host_hash|token_hash|ip_hash|invite/);
  assert.ok(!('id' in v.people[0]), 'RSVP ids are for the host only');
});

test('changing an answer uses the private link and never adds a second person', async () => {
  const env = mkEnv(); const m = await create(env);
  const { token } = await answer(env, m.id, 'Ravi', 'yes');
  assert.equal((await answer(env, m.id, 'Ravi K', 'no', { token })).status, 200);
  const v = await get(env, m.id, { token });
  assert.equal(v.role, 'attendee'); assert.equal(v.people.length, 1);
  assert.deepEqual(v.you, { name: 'Ravi K', answer: 'no', wait: 0 });
  assert.equal(v.people[0].you, true);
  // A made-up token is just a new person, not a takeover.
  assert.equal((await get(env, m.id, { token: 'f'.repeat(32) })).role, 'visitor');
});

test('limit and waitlist through the API: the next person moves up when someone says no, or the host adds places', async () => {
  const env = mkEnv(); const m = await create(env, { max: '2' });
  const t = [];
  for (const [i, n] of ['A', 'B', 'C', 'D'].entries()) t.push((await answer(env, m.id, n, 'yes', { ip: `9.9.9.${i}` })).token);
  let v = await get(env, m.id, { token: t[3] });
  assert.deepEqual(v.counts, { yes: 2, waitlist: 2, maybe: 0, no: 0 });
  assert.equal(v.you.wait, 2);
  await answer(env, m.id, 'A', 'no', { token: t[0] });
  v = await get(env, m.id, { token: t[2] });
  assert.equal(v.you.wait, 0, 'C has a place now'); assert.equal(v.counts.waitlist, 1);
  // Changing back to yes puts you at the back of the queue, not your old place.
  await answer(env, m.id, 'A', 'yes', { token: t[0] });
  assert.equal((await get(env, m.id, { token: t[0] })).you.wait, 2);
  assert.equal((await hostDo(env, m.id, m.host, { ...MEET, action: 'edit', max: '10' })).status, 200);
  assert.deepEqual((await get(env, m.id)).counts, { yes: 4, waitlist: 0, maybe: 0, no: 0 });
});

test('attendee list visibility: everyone, participants only, host only; counts are always shown', async () => {
  for (const [list, visitor, attendee] of [['everyone', true, true], ['participants', false, true], ['host', false, false]]) {
    const env = mkEnv(); const m = await create(env, { list });
    const { token } = await answer(env, m.id, 'Ravi', 'yes');
    const v = await get(env, m.id), a = await get(env, m.id, { token }), h = await get(env, m.id, { token: m.host });
    assert.equal(v.people !== null, visitor, `${list}: visitor`);
    assert.equal(a.people !== null, attendee, `${list}: attendee`);
    assert.equal(h.role, 'host'); assert.equal(h.people.length, 1); assert.ok(h.people[0].id, 'host gets ids to remove people');
    assert.equal(v.counts.yes, 1, `${list}: counts are public`);
    if (!visitor) assert.ok(!JSON.stringify(v).includes('Ravi'));
  }
});

test('invite only: the code is needed to see or answer; a new code locks out the old link but not people who answered', async () => {
  const env = mkEnv(); const m = await create(env, { access: 'invite' });
  assert.match(m.invite, /^[0-9a-f]{12}$/);
  assert.equal((await get(env, m.id)).error, 'invite');
  assert.equal((await answer(env, m.id, 'Ravi', 'yes')).status, 403);
  const q = `?i=${m.invite}`;
  assert.equal((await get(env, m.id, { q })).status, 200);
  const { token } = await answer(env, m.id, 'Ravi', 'yes', { q });
  const fresh = await hostDo(env, m.id, m.host, { action: 'invite' });
  assert.notEqual(fresh.invite, m.invite);
  assert.equal((await get(env, m.id, { q })).status, 403, 'old invite link stops working');
  assert.equal((await get(env, m.id, { q: `?i=${fresh.invite}` })).status, 200);
  const mine = await get(env, m.id, { token });
  assert.equal(mine.status, 200, 'people who answered keep access'); assert.equal(mine.invite, fresh.invite);
  assert.equal((await answer(env, m.id, 'Ravi', 'maybe', { token })).status, 200);
  const p = await page(env, m.id);
  assert.match(p.html, /This meetup is invite only/); assert.doesNotMatch(p.html, /<h1>Sunday coffee<\/h1>|Strong coffee|hosted by Asha/, 'no details without the code');
  assert.match((await page(env, m.id, `?i=${fresh.invite}`)).html, /<h1>Sunday coffee<\/h1>/);
});

test('host tools: only the host link works; edit, cancel, reopen, remove someone, post and delete updates', async () => {
  const env = mkEnv(); const m = await create(env);
  const { token } = await answer(env, m.id, 'Ravi', 'yes');
  for (const bad of [undefined, token, 'x'.repeat(32)]) assert.equal((await hostDo(env, m.id, bad, { action: 'cancel' })).status, 403);
  assert.equal((await hostDo(env, m.id, m.host, { ...MEET, action: 'edit', title: 'x' })).status, 400);
  assert.equal((await hostDo(env, m.id, m.host, { ...MEET, action: 'edit', place: 'Viman Nagar', time: '10:00' })).status, 200);
  let v = await get(env, m.id); assert.equal(v.place, 'Viman Nagar'); assert.equal(v.time, '10:00');
  assert.equal((await hostDo(env, m.id, m.host, { action: 'announce', text: 'Moved to 10, see you there' })).status, 200);
  assert.equal((await hostDo(env, m.id, m.host, { action: 'announce', text: 'call 98765 43210' })).status, 400);
  v = await get(env, m.id); assert.deepEqual(v.updates.map((u) => u.text), ['Moved to 10, see you there']); assert.ok(!('id' in v.updates[0]));
  const h = await get(env, m.id, { token: m.host });
  assert.equal((await hostDo(env, m.id, m.host, { action: 'unannounce', update: h.updates[0].id })).status, 200);
  assert.equal((await get(env, m.id)).updates.length, 0);
  assert.equal((await hostDo(env, m.id, m.host, { action: 'remove', rsvp: h.people[0].id })).status, 200);
  assert.equal((await get(env, m.id)).counts.yes, 0);
  const back = await answer(env, m.id, 'Ravi', 'yes', { token });
  assert.equal(back.status, 403); assert.match(back.error, /removed/);
  assert.equal((await get(env, m.id, { token })).removed, true);
  assert.equal((await hostDo(env, m.id, m.host, { action: 'cancel' })).status, 200);
  assert.equal((await answer(env, m.id, 'Meera', 'yes')).status, 409);
  assert.match((await page(env, m.id)).html, /The host cancelled this meetup/);
  assert.equal((await hostDo(env, m.id, m.host, { action: 'reopen' })).status, 200);
  assert.equal((await answer(env, m.id, 'Meera', 'yes')).status, 200);
});

test('a cover image is sanitised, served only with access, and replaceable or removable by the host', async () => {
  const env = mkEnv();
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...MEET, access: 'invite' })) fd.set(k, v);
  fd.set('image', new File([Buffer.from(FIX.png, 'base64')], 'c.png', { type: 'image/png' }));
  const r = await cal.createMeetup(req('POST', '/api/cal', { body: fd }), env, NOW);
  const m = await r.json();
  assert.equal(r.status, 200);
  const img = async (q = '') => cal.meetupImage(req('GET', `/api/cal/${m.id}/image${q}`), env, m.id);
  assert.equal((await img()).status, 404, 'invite-only image needs the code');
  const ok = await img(`?i=${m.invite}`);
  assert.equal(ok.status, 200); assert.equal(ok.headers.get('content-type'), 'image/png'); assert.match(ok.headers.get('cache-control'), /^private/);
  const bytes = new Uint8Array(await ok.arrayBuffer());
  assert.ok(!Buffer.from(bytes).toString('latin1').includes('secret-gps'), 'metadata is stripped');
  assert.equal((await hostDo(env, m.id, m.host, { ...MEET, access: 'invite', action: 'edit', remove_image: '1' })).status, 200);
  assert.equal((await img(`?i=${m.invite}`)).status, 404);
  const bad = new FormData(); for (const [k, v] of Object.entries(MEET)) bad.set(k, v);
  bad.set('image', new File([Buffer.from('<svg onload=alert(1)>')], 'x.png', { type: 'image/png' }));
  assert.equal((await cal.createMeetup(req('POST', '/api/cal', { body: bad }), env, NOW)).status, 400);
});

test('reports hide a meetup at three; the owner sees public and reported meetups and can approve or remove', async () => {
  const env = mkEnv(); const pub = await create(env, { access: 'public' }); const other = await create(env, {}, '5.5.5.5');
  for (const ip of ['7.0.0.1', '7.0.0.2', '7.0.0.3']) await cal.reportMeetup(req('POST', `/api/cal/${other.id}/report`, { ip }), env, other.id, NOW);
  assert.equal((await get(env, other.id)).error, 'review');
  assert.equal((await get(env, other.id, { token: other.host })).status, 200, 'host still sees it');
  assert.match((await page(env, other.id)).html, /This meetup is being checked/);
  assert.equal((await cal.adminMeetups(req('GET', '/api/admin/cal'), env, NOW)).status, 403);
  const cookie = (await adminLogin(req('POST', '/api/admin/login', { body: { passphrase: PASS } }), env, NOW)).headers.get('set-cookie').split(';')[0];
  const list = await (await cal.adminMeetups(req('GET', '/api/admin/cal', { headers: { cookie } }), env, NOW)).json();
  assert.deepEqual(list.meetups.map((x) => x.id).sort(), [pub.id, other.id].sort());
  const decide = (id, action) => cal.adminDecideMeetup(req('POST', '/api/admin/cal', { body: { id, action }, headers: { cookie } }), env, NOW);
  assert.equal((await decide(other.id, 'approve')).status, 200);
  assert.equal((await get(env, other.id)).status, 200, 'approving clears the reports');
  assert.equal((await decide(pub.id, 'approve')).status, 200);
  let p = await page(env, pub.id);
  assert.match(p.html, /<meta name="robots" content="index,follow/); assert.equal(p.headers.get('x-robots-tag'), null);
  await hostDo(env, pub.id, pub.host, { ...MEET, access: 'public', action: 'edit', title: 'Changed after approval' });
  p = await page(env, pub.id);
  assert.match(p.html, /noindex/, 'an edit needs approval again'); assert.equal(p.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await decide(pub.id, 'remove')).status, 200);
  assert.equal((await get(env, pub.id)).status, 404);
  assert.equal((await page(env, pub.id)).status, 404);
});

test('the meetup page: details filled in on the server, escaped, with preview tags; unlisted pages are noindex', async () => {
  const env = mkEnv();
  const m = await create(env, { title: '<script>alert(1)</script> chai', description: 'Line one\nline <b>two</b>' });
  await answer(env, m.id, 'Ravi', 'yes');
  const p = await page(env, m.id);
  assert.equal(p.status, 200);
  assert.ok(!p.html.includes('<script>alert(1)'), 'title is escaped');
  assert.match(p.html, /<h1>&lt;script&gt;alert\(1\)&lt;\/script&gt; chai<\/h1>/);
  assert.match(p.html, /Line one<br>line &lt;b&gt;two&lt;\/b&gt;/);
  assert.match(p.html, /<title>&lt;script&gt;alert\(1\)&lt;\/script&gt; chai \| Peak Pune<\/title>/);
  assert.match(p.html, new RegExp(`<meta property="og:url" content="https://peakpune.test/cal/${m.id}">`));
  assert.match(p.html, new RegExp(`<link rel="canonical" href="https://peakpune.test/cal/${m.id}">`));
  assert.match(p.html, /<meta property="og:description" content="Sun 20 Dec 2026, 9:30 am · Kalyani Nagar · hosted by Asha\./);
  assert.match(p.html, /<meta name="robots" content="noindex,nofollow">/); assert.equal(p.headers.get('x-robots-tag'), 'noindex');
  assert.match(p.html, /1 person coming · 0 maybe · 0 can&#39;t make it/);
  assert.match(p.html, /<div id="cal-new" hidden>/); assert.match(p.html, new RegExp(`<div id="cal-view" data-id="${m.id}" data-gate="">`));
  assert.ok(!p.html.includes('application/ld+json'), 'the /cal/ page structured data is not reused for a meetup');
  assert.equal((p.html.match(/<title>/g) || []).length, 1);
  assert.match(p.html, /href="https:\/\/maps\.app\.goo\.gl\/abc123" target="_blank" rel="noopener noreferrer"/);
  const dollars = await create(env, { title: "Win $$ and $& $' prizes", description: "Bring $` change" });
  const dp = await page(env, dollars.id);
  assert.match(dp.html, /<h1>Win \$\$ and \$&amp; \$&#39; prizes<\/h1>/, 'dollar patterns stay literal');
  assert.match(dp.html, /<title>Win \$\$ and \$&amp; \$&#39; prizes \| Peak Pune<\/title>/);
  assert.match(dp.html, /Bring \$` change/);
  assert.equal((dp.html.match(/<\/html>/g) || []).length, 1, 'the page is not duplicated into itself');
  const gone = await page(env, 'zzzzzzzzzz');
  assert.equal(gone.status, 404); assert.match(gone.html, /No meetup at this link/);
  assert.equal((await page(env, '../../etc')).status, 404);
});

test('the page sends the site security headers itself, matching public/_headers', async () => {
  const env = mkEnv(); const m = await create(env);
  const p = await page(env, m.id);
  const site = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').match(/^\/\*\n  Content-Security-Policy: (.*)$/m)[1];
  assert.equal(cal.CSP, site);
  assert.equal(p.headers.get('content-security-policy'), site);
  assert.equal(p.headers.get('x-frame-options'), 'DENY');
  assert.equal(p.headers.get('cache-control'), 'no-store');
});

test('works before the migration is run, and the code schema matches the migration', async () => {
  const env = mkEnv(false);
  const m = await create(env); assert.equal(m.status, 200);
  const fromCode = env.DB.raw.prepare("SELECT name, sql FROM sqlite_master WHERE name LIKE 'meetup%' ORDER BY name").all();
  const ref = new DatabaseSync(':memory:'); ref.exec(migration);
  const fromFile = ref.prepare("SELECT name, sql FROM sqlite_master WHERE name LIKE 'meetup%' ORDER BY name").all();
  const norm = (rows) => rows.map((r) => [r.name, String(r.sql).replace(/\s+/g, ' ')]);
  assert.deepEqual(norm(fromCode), norm(fromFile));
});

test('abuse limits: honeypot fakes success and stores nothing; hourly limits; cross-site posts refused', async () => {
  const env = mkEnv();
  const bot = await create(env, { website: 'spam' });
  assert.equal(bot.status, 200); assert.equal(bot.id, undefined);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS c FROM meetups').get().c, 0);
  // A host who answers and posts updates is not blocked from making a meetup: the counters are separate.
  const first = await create(env, {}, '8.8.8.8');
  for (let i = 0; i < 6; i++) await answer(env, first.id, 'P' + i, 'yes', { ip: '8.8.8.8' });
  for (let i = 0; i < 4; i++) assert.equal((await create(env, {}, '8.8.8.8')).status, 200);
  assert.equal((await create(env, {}, '8.8.8.8')).status, 429);
  const r = await cal.createMeetup(req('POST', '/api/cal', { body: MEET, headers: { origin: 'https://evil.example' } }), env, NOW);
  assert.equal(r.status, 403);
});

test('add to calendar: Google link and .ics carry the plan in Pune time; invite-only stays gated, cancelled drops out', async () => {
  const env = mkEnv(), m = await create(env);
  const ics = async (id, q = '') => { const r = await cal.meetupIcs(req('GET', `/api/cal/${id}/ics${q}`), env, id); return { status: r.status, type: r.headers.get('content-type'), text: await r.text() }; };
  const { html } = await page(env, m.id);
  assert.match(html, /calendar\.google\.com[^"]*20261220T040000Z/);
  const f = await ics(m.id);
  assert.equal(f.status, 200); assert.match(f.type, /text\/calendar/);
  assert.match(f.text, /DTSTART[^\r\n]*20261220T040000Z/); assert.match(f.text, /SUMMARY:Sunday coffee/);
  const p = await create(env, { access: 'invite' }, '3.3.3.3');
  assert.equal((await ics(p.id)).status, 404);
  assert.equal((await ics(p.id, `?i=${p.invite}`)).status, 200);
  await hostDo(env, m.id, m.host, { action: 'cancel' });
  assert.equal((await ics(m.id)).status, 404);
  assert.doesNotMatch((await page(env, m.id)).html, /Add to Google Calendar/);
});
