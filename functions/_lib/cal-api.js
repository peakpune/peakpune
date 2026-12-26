// Meetups (/cal/). Pure handlers: (request, env, now) -> Response; Pages Functions wrap them.
// Same storage and abuse model as plans and pools: D1, salted IP hashes, hourly rate limit, honeypot.
// No accounts: the host and each attendee get a random secret; only its SHA-256 hash is stored.
// Secrets travel in the x-cal-token header (or the RSVP body), never in a URL the server sees.
import { json, hex, ipHash, sameOrigin, rateLimit, readBody, isAdmin, IMAGE_MAX_BYTES } from './api.js';
import { googleUrl, ics } from '../../scripts/calendar.mjs';
import { sanitizeImage } from '../../src/image-sanitize.js';
import { isHoneypotTripped, RATE_LIMIT_PER_HOUR } from '../../src/abuse-guard.js';
import { validateMeetup, validateRsvp, validateUpdate, standing, istDate, MIN_FILL_MS } from '../../src/cal-submission.js';

// Meetup counters are kept apart from plans and from each other (as login is), so a group answering from one
// office or campus network, or a busy host, never blocks someone from making a meetup.
const MAX_LIVE = 2000, MAX_RSVPS = 500, MAX_UPDATES = 30, HIDE_AT_REPORTS = 3, ACTIONS_PER_HOUR = 200;
const limit = async (env, kind, request, now) => rateLimit(env, `${kind}|${await ipHash(request, env)}`, now);
// Same policy as public/_headers (tests/cal.test.js keeps them equal): _headers does not apply to Function responses.
export const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://gc.zgo.at; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org; font-src 'self'; connect-src 'self' https://tiles.openfreemap.org https://api.open-meteo.com https://air-quality-api.open-meteo.com https://peakpune.goatcounter.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; worker-src 'self' blob:; manifest-src 'self'; upgrade-insecure-requests";

// Kept in step with migrations/0008_meetups.sql (a test compares them). Created on first use, once per database binding.
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meetups (
  id TEXT PRIMARY KEY, host_hash TEXT NOT NULL, invite TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL, host TEXT NOT NULL, kind TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL,
  place TEXT NOT NULL, maps TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', info TEXT NOT NULL DEFAULT '',
  max INTEGER NOT NULL DEFAULT 0, list TEXT NOT NULL DEFAULT 'everyone', access TEXT NOT NULL DEFAULT 'unlisted',
  status TEXT NOT NULL DEFAULT 'live', approved INTEGER NOT NULL DEFAULT 0, image_type TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, ip_hash TEXT NOT NULL
)`,
  'CREATE INDEX IF NOT EXISTS meetups_date ON meetups (date)',
  `CREATE TABLE IF NOT EXISTS meetup_rsvps (
  id TEXT PRIMARY KEY, meetup_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL, answer TEXT NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0, yes_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL
)`,
  'CREATE INDEX IF NOT EXISTS meetup_rsvps_meetup ON meetup_rsvps (meetup_id)',
  'CREATE TABLE IF NOT EXISTS meetup_updates (id TEXT PRIMARY KEY, meetup_id TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS meetup_updates_meetup ON meetup_updates (meetup_id, created_at)',
  'CREATE TABLE IF NOT EXISTS meetup_images (meetup_id TEXT PRIMARY KEY, type TEXT NOT NULL, bytes BLOB NOT NULL)',
  'CREATE TABLE IF NOT EXISTS meetup_reports (meetup_id TEXT NOT NULL, ip_hash TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (meetup_id, ip_hash))',
];
const schemas = new WeakMap();
function ensure(env) {
  let ready = schemas.get(env.DB);
  if (!ready) {
    ready = (async () => { for (const s of SCHEMA) await env.DB.prepare(s).run(); })().catch((e) => { schemas.delete(env.DB); throw e; });
    schemas.set(env.DB, ready);
  }
  return ready;
}

const ALPHA = '23456789abcdefghjkmnpqrstuvwxyz'; // no 0/o, 1/l/i: easy to read out
const shortId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => ALPHA[b % ALPHA.length]).join('');
const secret = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ready = (env) => env.DB && (env.HASH_SALT || env.ADMIN_PASSPHRASE);
export const ID_RE = /^[2-9a-hjkmnp-z]{10}$/;

const load = (env, id) => (ID_RE.test(String(id)) ? env.DB.prepare('SELECT m.*, (SELECT COUNT(*) FROM meetup_reports r WHERE r.meetup_id = m.id) AS reports FROM meetups m WHERE m.id = ?').bind(String(id)).first() : null);

// host, attendee (holds an RSVP secret for this meetup) or visitor.
async function roleOf(env, m, token) {
  if (!token) return { role: 'visitor' };
  const h = await sha(String(token));
  if (h === m.host_hash) return { role: 'host' };
  const r = await env.DB.prepare('SELECT id, removed FROM meetup_rsvps WHERE token_hash = ? AND meetup_id = ?').bind(h, m.id).first();
  if (!r) return { role: 'visitor' };
  return r.removed ? { role: 'visitor', removed: true } : { role: 'attendee', rsvpId: r.id };
}
const inviteOk = (request, m) => m.access !== 'invite' || new URL(request.url).searchParams.get('i') === m.invite;
// Why someone may not see a meetup: gone (no such meetup, or removed by Peak Pune), invite (invite-only, no code), review (reported).
function gate(m, who, request) {
  if (!m || m.status === 'removed') return 'gone';
  if (who.role === 'host') return '';
  if (who.role !== 'attendee' && !inviteOk(request, m)) return 'invite';
  return m.reports >= HIDE_AT_REPORTS ? 'review' : '';
}
const denied = (g) => json({ error: g }, g === 'gone' ? 404 : 403);
const isOpen = (m, now) => m.status === 'live' && m.date >= istDate(now);
const imageUrl = (m) => (m.image_type ? `/api/cal/${m.id}/image${m.access === 'invite' ? `?i=${m.invite}` : ''}` : '');

async function rsvpsOf(env, m) {
  return (await env.DB.prepare('SELECT id, name, answer, yes_at, created_at FROM meetup_rsvps WHERE meetup_id = ? AND removed = 0 ORDER BY created_at').bind(m.id).all()).results;
}
async function updatesOf(env, m) {
  return (await env.DB.prepare('SELECT id, text, created_at FROM meetup_updates WHERE meetup_id = ? ORDER BY created_at DESC').bind(m.id).all()).results;
}

async function cleanImage(file) {
  if (file.size > IMAGE_MAX_BYTES) return { error: json({ error: 'image too large (max 1 MB)' }, 400) };
  const c = sanitizeImage(new Uint8Array(await file.arrayBuffer()));
  return c.ok ? c : { error: json({ error: 'image rejected: ' + c.reason }, 400) };
}

// What the page shows to this person. Never includes a secret, a hash or an IP hash.
export async function view(env, m, who, now = new Date()) {
  const rsvps = await rsvpsOf(env, m);
  const { place, counts } = standing(rsvps, m.max);
  const host = who.role === 'host';
  const names = host || m.list === 'everyone' || (m.list === 'participants' && who.role === 'attendee');
  const out = {
    id: m.id, title: m.title, host: m.host, kind: m.kind, date: m.date, time: m.time, place: m.place, maps: m.maps,
    description: m.description, info: m.info, max: m.max, list: m.list, access: m.access, status: m.status, image: imageUrl(m),
    counts, open: isOpen(m, now), role: who.role,
    people: names ? rsvps.map((r) => ({ ...(host ? { id: r.id } : {}), name: r.name, answer: r.answer, wait: place.get(r.id) || 0, you: r.id === who.rsvpId })) : null,
    updates: (await updatesOf(env, m)).map((u) => ({ ...(host ? { id: u.id } : {}), text: u.text, at: u.created_at })),
  };
  const me = rsvps.find((r) => r.id === who.rsvpId);
  if (me) out.you = { name: me.name, answer: me.answer, wait: place.get(me.id) || 0 };
  if (who.removed) out.removed = true;
  if (host || me) out.invite = m.access === 'invite' ? m.invite : '';
  if (host) Object.assign(out, { approved: !!m.approved, reports: m.reports });
  return out;
}

export async function createMeetup(request, env, now = new Date()) {
  if (!ready(env)) return json({ error: 'unavailable' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const { body, file, error } = await readBody(request); if (error) return error;
  const startedAt = Number(body?.t);
  if (isHoneypotTripped(body) || (Number.isFinite(startedAt) && now.getTime() - startedAt < MIN_FILL_MS)) return json({ ok: true }); // bot: fake success, nothing stored
  await ensure(env);
  const hash = await ipHash(request, env);
  if ((await limit(env, 'cal-new', request, now)) > RATE_LIMIT_PER_HOUR) return json({ error: 'too many submissions, try later' }, 429);
  if ((await env.DB.prepare('SELECT COUNT(*) AS c FROM meetups WHERE date >= ?').bind(istDate(now)).first()).c >= MAX_LIVE) return json({ error: 'full, try later' }, 503);
  const v = validateMeetup(body, { now }); if (!v.ok) return json({ error: v.errors.join(', ') }, 400);
  const img = file ? await cleanImage(file) : null; if (img?.error) return img.error;
  const m = v.meetup, id = shortId(), host = secret(), invite = secret().slice(0, 12), t = now.getTime();
  await env.DB.prepare('INSERT INTO meetups (id, host_hash, invite, title, host, kind, date, time, place, maps, description, info, max, list, access, image_type, created_at, updated_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, await sha(host), invite, m.title, m.host, m.kind, m.date, m.time, m.place, m.maps, m.description, m.info, m.max, m.list, m.access, img ? img.type : '', t, t, hash).run();
  if (img) await env.DB.prepare('INSERT INTO meetup_images (meetup_id, type, bytes) VALUES (?, ?, ?)').bind(id, img.type, img.bytes).run();
  return json({ ok: true, id, host, invite: m.access === 'invite' ? invite : '' });
}

export async function getMeetup(request, env, id, now = new Date()) {
  if (!env.DB) return json({ error: 'unavailable' }, 503);
  await ensure(env);
  const m = await load(env, id);
  const who = m ? await roleOf(env, m, request.headers.get('x-cal-token')) : {};
  const g = gate(m, who, request); if (g) return denied(g);
  return json(await view(env, m, who, now));
}

export async function rsvp(request, env, id, now = new Date()) {
  if (!ready(env)) return json({ error: 'unavailable' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const { body, error } = await readBody(request); if (error) return error;
  if (isHoneypotTripped(body)) return json({ ok: true });
  await ensure(env);
  const m = await load(env, id);
  // The RSVP secret (body) wins over the host secret (header): a host who also answered updates their own answer.
  const who = m ? await roleOf(env, m, body?.token || request.headers.get('x-cal-token')) : {};
  if (who.removed) return json({ error: 'the host removed you from this meetup' }, 403);
  const g = gate(m, who, request); if (g) return denied(g);
  if (!isOpen(m, now)) return json({ error: m.status === 'cancelled' ? 'this meetup was cancelled' : 'this meetup has already happened' }, 409);
  const v = validateRsvp(body); if (!v.ok) return json({ error: v.errors.join(', ') }, 400);
  const hash = await ipHash(request, env);
  if ((await limit(env, 'cal', request, now)) > ACTIONS_PER_HOUR) return json({ error: 'too many requests, try later' }, 429);
  const t = now.getTime();
  if (who.role === 'attendee') {
    // SQLite evaluates every SET expression against the old row: yes_at moves only when the answer turns into yes.
    await env.DB.prepare("UPDATE meetup_rsvps SET yes_at = CASE WHEN ? = 'yes' AND answer <> 'yes' THEN ? ELSE yes_at END, name = ?, answer = ? WHERE id = ?")
      .bind(v.answer, t, v.name, v.answer, who.rsvpId).run();
    return json({ ok: true });
  }
  if ((await env.DB.prepare('SELECT COUNT(*) AS c FROM meetup_rsvps WHERE meetup_id = ?').bind(m.id).first()).c >= MAX_RSVPS) return json({ error: 'this meetup has too many answers already' }, 409);
  const token = secret();
  await env.DB.prepare('INSERT INTO meetup_rsvps (id, meetup_id, token_hash, name, answer, yes_at, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(hex(crypto.getRandomValues(new Uint8Array(9))), m.id, await sha(token), v.name, v.answer, v.answer === 'yes' ? t : 0, t, hash).run();
  return json({ ok: true, token });
}

export async function hostAction(request, env, id, now = new Date()) {
  if (!ready(env)) return json({ error: 'unavailable' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const { body, file, error } = await readBody(request); if (error) return error;
  await ensure(env);
  const m = await load(env, id);
  if (!m || m.status === 'removed') return denied('gone');
  if ((await roleOf(env, m, request.headers.get('x-cal-token'))).role !== 'host') return json({ error: 'forbidden' }, 403);
  if ((await limit(env, 'cal', request, now)) > ACTIONS_PER_HOUR) return json({ error: 'too many requests, try later' }, 429);
  const t = now.getTime(), run = (sql, ...a) => env.DB.prepare(sql).bind(...a).run();
  switch (body?.action) {
    case 'edit': {
      const v = validateMeetup(body, { now }); if (!v.ok) return json({ error: v.errors.join(', ') }, 400);
      const img = file ? await cleanImage(file) : null; if (img?.error) return img.error;
      const x = v.meetup;
      // Any edit takes a public meetup back out of search until Peak Pune approves it again.
      await run('UPDATE meetups SET title = ?, host = ?, kind = ?, date = ?, time = ?, place = ?, maps = ?, description = ?, info = ?, max = ?, list = ?, access = ?, approved = 0, updated_at = ? WHERE id = ?',
        x.title, x.host, x.kind, x.date, x.time, x.place, x.maps, x.description, x.info, x.max, x.list, x.access, t, m.id);
      if (img) {
        await run('INSERT INTO meetup_images (meetup_id, type, bytes) VALUES (?, ?, ?) ON CONFLICT (meetup_id) DO UPDATE SET type = excluded.type, bytes = excluded.bytes', m.id, img.type, img.bytes);
        await run('UPDATE meetups SET image_type = ? WHERE id = ?', img.type, m.id);
      } else if (String(body.remove_image) === '1') {
        await run('DELETE FROM meetup_images WHERE meetup_id = ?', m.id);
        await run("UPDATE meetups SET image_type = '' WHERE id = ?", m.id);
      }
      return json({ ok: true });
    }
    case 'cancel': case 'reopen':
      await run('UPDATE meetups SET status = ?, updated_at = ? WHERE id = ?', body.action === 'cancel' ? 'cancelled' : 'live', t, m.id);
      return json({ ok: true });
    case 'remove': {
      const r = await run('UPDATE meetup_rsvps SET removed = 1 WHERE id = ? AND meetup_id = ?', String(body.rsvp ?? ''), m.id);
      return (r.meta?.changes ?? 0) ? json({ ok: true }) : json({ error: 'not found' }, 404);
    }
    case 'announce': {
      const v = validateUpdate(body); if (!v.ok) return json({ error: v.errors.join(', ') }, 400);
      if ((await env.DB.prepare('SELECT COUNT(*) AS c FROM meetup_updates WHERE meetup_id = ?').bind(m.id).first()).c >= MAX_UPDATES) return json({ error: `at most ${MAX_UPDATES} updates; delete an old one first` }, 409);
      await run('INSERT INTO meetup_updates (id, meetup_id, text, created_at) VALUES (?, ?, ?, ?)', hex(crypto.getRandomValues(new Uint8Array(9))), m.id, v.text, t);
      return json({ ok: true });
    }
    case 'unannounce':
      await run('DELETE FROM meetup_updates WHERE id = ? AND meetup_id = ?', String(body.update ?? ''), m.id);
      return json({ ok: true });
    case 'invite': { // a new invite link; the old one stops working, people who already answered keep access
      const invite = secret().slice(0, 12);
      await run('UPDATE meetups SET invite = ?, updated_at = ? WHERE id = ?', invite, t, m.id);
      return json({ ok: true, invite });
    }
    default: return json({ error: 'bad request' }, 400);
  }
}

export async function reportMeetup(request, env, id, now = new Date()) {
  if (!ready(env)) return json({ error: 'unavailable' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  await ensure(env);
  const m = await load(env, id); if (!m || m.status === 'removed') return denied('gone');
  const hash = await ipHash(request, env);
  if ((await limit(env, 'cal', request, now)) > ACTIONS_PER_HOUR) return json({ error: 'too many requests, try later' }, 429);
  await env.DB.prepare('INSERT OR IGNORE INTO meetup_reports (meetup_id, ip_hash, created_at) VALUES (?, ?, ?)').bind(m.id, hash, now.getTime()).run();
  return json({ ok: true });
}

export async function meetupImage(request, env, id) {
  if (!env.DB) return new Response('not found', { status: 404 });
  await ensure(env);
  const m = await load(env, id);
  if (gate(m, { role: 'visitor' }, request)) return new Response('not found', { status: 404 });
  const row = await env.DB.prepare('SELECT type, bytes FROM meetup_images WHERE meetup_id = ?').bind(m.id).first();
  if (!row) return new Response('not found', { status: 404 });
  return new Response(new Uint8Array(row.bytes), { headers: { 'content-type': 'image/' + row.type, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'cache-control': (m.access === 'invite' ? 'private' : 'public') + ', max-age=300' } });
}

// ---- Owner review in /backend: public meetups waiting for approval, and any meetup someone reported. ----
export async function adminMeetups(request, env, now = new Date()) {
  if (!(await isAdmin(request, env, now))) return json({ error: 'forbidden' }, 403);
  await ensure(env);
  const rows = (await env.DB.prepare("SELECT m.*, (SELECT COUNT(*) FROM meetup_reports r WHERE r.meetup_id = m.id) AS reports FROM meetups m WHERE m.status <> 'removed' AND m.date >= ? AND ((m.access = 'public' AND m.approved = 0) OR (SELECT COUNT(*) FROM meetup_reports r WHERE r.meetup_id = m.id) > 0) ORDER BY m.date LIMIT 100").bind(istDate(now)).all()).results;
  return json({ meetups: rows.map((m) => ({ id: m.id, title: m.title, host: m.host, kind: m.kind, date: m.date, time: m.time, place: m.place, description: m.description, info: m.info, access: m.access, approved: !!m.approved, reports: m.reports, link: `/cal/${m.id}${m.access === 'invite' ? `?i=${m.invite}` : ''}`, image: imageUrl(m) })) });
}
export async function adminDecideMeetup(request, env, now = new Date()) {
  if (!(await isAdmin(request, env, now))) return json({ error: 'forbidden' }, 403);
  if (!sameOrigin(request) || !(request.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'forbidden' }, 403);
  const { id, action } = await request.json().catch(() => ({}));
  await ensure(env);
  if (action === 'approve') {
    await env.DB.prepare("UPDATE meetups SET approved = CASE WHEN access = 'public' THEN 1 ELSE approved END WHERE id = ?").bind(String(id)).run();
    await env.DB.prepare('DELETE FROM meetup_reports WHERE meetup_id = ?').bind(String(id)).run();
  } else if (action === 'remove') await env.DB.prepare("UPDATE meetups SET status = 'removed' WHERE id = ?").bind(String(id)).run();
  else return json({ error: 'bad request' }, 400);
  return json({ ok: true });
}

// ---- The meetup page: the built /cal/ page with this meetup's details and preview tags filled in. ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function when(date, time) {
  const d = new Date(date + 'T00:00:00Z'), [h, mi] = time.split(':').map(Number);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
const paras = (s) => s.split('\n\n').map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const countsLine = (c) => [`${plural(c.yes, 'person', 'people')} coming`, `${c.maybe} maybe`, `${c.no} can't make it`, ...(c.waitlist ? [`${c.waitlist} on the waitlist`] : [])].join(' · ');
const GATES = {
  gone: ['Not found', 'No meetup at this link', 'It may have been removed, or the link is incomplete. Check the link with the person who sent it.'],
  invite: ['Invite only', 'This meetup is invite only', 'Open the full invite link the host sent you. If you have answered before, open your own RSVP link.'],
  review: ['Under review', 'This meetup is being checked', 'People reported it, so Peak Pune is taking a look. It shows again once it has been checked.'],
};

// The shape scripts/calendar.mjs expects. No end time is stored, so none is claimed.
const calEvent = (m) => ({ id: `meetup-${m.id}`, name: m.title, summary: m.description, start_date: m.date, start: `${m.date}T${m.time}:00+05:30`, address: m.place, status: 'verified', checked_at: new Date(m.updated_at).toISOString().slice(0, 10), url_deep: `https://peakpune.com/cal/${m.id}${m.access === 'invite' ? `?i=${m.invite}` : ''}`, note: `Hosted by ${m.host}. Plans can change: check the meetup page before you go.` });
export async function meetupIcs(request, env, id) {
  if (!env.DB) return new Response('not found', { status: 404 });
  await ensure(env);
  const m = await load(env, id);
  if (gate(m, { role: 'visitor' }, request) || m.status !== 'live') return new Response('not found', { status: 404 });
  return new Response(ics([calEvent(m)], (u) => u, m.title), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="meetup.ics"', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
}

function body(m, rsvps, updates, now) {
  const { counts } = standing(rsvps, m.max);
  const banner = m.status === 'cancelled' ? 'The host cancelled this meetup.' : m.date < istDate(now) ? 'This meetup has already happened.' : '';
  const img = imageUrl(m);
  return `<div class="hero hero-single"><div><div class="eyebrow">${esc(m.kind)} · hosted by ${esc(m.host)}</div><h1>${esc(m.title)}</h1><p class="lede">${esc(when(m.date, m.time))}</p></div></div>
${banner ? `<p class="stale" role="status">${banner}</p>` : ''}${img ? `<img class="cal-cover" src="${esc(img)}" alt="" width="1200" height="630">` : ''}
<section class="section cal-facts"><dl><div><dt>When</dt><dd>${esc(when(m.date, m.time))}</dd></div><div><dt>Where</dt><dd>${esc(m.place)}${m.maps ? ` <a class="chip" href="${esc(m.maps)}" target="_blank" rel="noopener noreferrer">Open in Google Maps</a>` : ''}</dd></div><div><dt>Host</dt><dd>${esc(m.host)}</dd></div>${m.max ? `<div><dt>Places</dt><dd>${m.max}; more people go on a waitlist</dd></div>` : ''}</dl>
${isOpen(m, now) ? `<p class="cal-row"><a class="chip" href="${esc(googleUrl(calEvent(m), (u) => u))}" target="_blank" rel="noopener noreferrer">Add to Google Calendar</a><a class="chip" href="/api/cal/${m.id}/ics${m.access === 'invite' ? `?i=${m.invite}` : ''}" download="meetup.ics">Download .ics</a></p>
` : ''}${m.description ? `<div class="cal-text">${paras(m.description)}</div>` : ''}${m.info ? `<h2>Good to know</h2><div class="cal-text">${paras(m.info)}</div>` : ''}</section>
${updates.length ? `<section class="section" id="cal-updates"><h2>Updates from ${esc(m.host)}</h2><ul class="cal-updates">${updates.map((u) => `<li><time datetime="${new Date(u.created_at).toISOString()}">${esc(new Date(u.created_at + 5.5 * 3600e3).toISOString().slice(0, 16).replace('T', ' '))} IST</time>${paras(u.text)}</li>`).join('')}</ul></section>` : ''}
<section class="section" id="cal-going"><h2>Who is coming</h2><p class="cal-counts" id="cal-counts">${esc(countsLine(counts))}</p><div id="cal-people" aria-live="polite"></div></section>
${isOpen(m, now) ? `<section class="section post-plan" id="cal-answer"><h2>Are you coming?</h2>
<form class="plan-form" id="cal-rsvp" novalidate><label class="full"><span>Your name</span><input name="name" maxlength="40" required autocomplete="name"></label>
<fieldset class="cal-answers full"><legend>Your answer</legend><label><input type="radio" name="answer" value="yes" required> Yes, I'm coming</label><label><input type="radio" name="answer" value="maybe"> Maybe, not sure yet</label><label><input type="radio" name="answer" value="no"> No, I can't make it</label></fieldset>
<input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
<p class="note">No sign-in. Your name ${m.list === 'everyone' ? 'is shown to anyone with this link' : m.list === 'participants' ? 'is shown to people who have answered' : 'is shown only to the host'}. Do not add a phone number or email. You get a private link to change your answer later.</p>
<button class="primary" type="submit">Send my answer</button><p class="note" id="cal-rsvp-status" role="status"></p></form></section>` : ''}
<div id="cal-host"></div>
<p class="note cal-report"><button type="button" class="chip" id="cal-report">Report this meetup</button> <span id="cal-report-status" role="status"></span></p>`;
}

function head(html, { title, description, url, image, index }) {
  // Replacer functions, not strings: a "$&" or "$'" typed by a host must stay literal text.
  const meta = (attr, key, value) => { html = html.replace(new RegExp(`<meta ${attr}="${key}" content="[^"]*">`), () => `<meta ${attr}="${key}" content="${esc(value)}">`); };
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`).replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${esc(url)}">`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/, '');
  meta('name', 'robots', index ? 'index,follow,max-image-preview:large' : 'noindex,nofollow');
  for (const [a, k] of [['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']]) meta(a, k, description);
  for (const [a, k] of [['property', 'og:title'], ['name', 'twitter:title']]) meta(a, k, title);
  meta('property', 'og:url', url);
  if (image) { for (const [a, k] of [['property', 'og:image'], ['name', 'twitter:image']]) meta(a, k, image); html = html.replace(/<meta property="og:image:(width|height)" content="[^"]*">\n?/g, () => ''); }
  meta('property', 'og:image:alt', title);
  return html;
}

export async function meetupPage(request, env, id, now = new Date()) {
  const url = new URL(request.url);
  let html = await (await env.ASSETS.fetch(new URL('/cal/', url))).text();
  if (env.DB) await ensure(env);
  const m = env.DB ? await load(env, id) : null;
  const g = gate(m, { role: 'visitor' }, request);
  const index = !g && m.access === 'public' && m.approved === 1 && m.status === 'live';
  let view, meta;
  if (g) {
    const [eyebrow, h1, text] = GATES[g];
    view = `<div class="hero hero-single"><div><div class="eyebrow">${eyebrow}</div><h1>${h1}</h1><p class="lede">${text}</p></div></div><p><a class="primary" href="/cal/">Plan your own meetup</a></p>`;
    meta = { title: `${h1} | Peak Pune`, description: 'A meetup on Peak Pune.', url: `${url.origin}/cal/${encodeURIComponent(id)}` };
  } else {
    view = body(m, await rsvpsOf(env, m), await updatesOf(env, m), now);
    const desc = `${when(m.date, m.time)} · ${m.place} · hosted by ${m.host}. ${m.description}`.replace(/\s+/g, ' ').slice(0, 200);
    meta = { title: `${m.title} | Peak Pune`, description: desc, url: `${url.origin}/cal/${m.id}${m.access === 'invite' ? `?i=${m.invite}` : ''}`, image: m.image_type ? url.origin + imageUrl(m) : '', index };
  }
  html = head(html, meta)
    .replace('<div id="cal-new">', '<div id="cal-new" hidden>')
    .replace('<div id="cal-view" hidden></div>', () => `<div id="cal-view" data-id="${esc(m?.id ?? '')}" data-gate="${g}">${view}</div>`);
  return new Response(html, {
    status: g === 'gone' ? 404 : 200,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': CSP,
      'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin',
      'strict-transport-security': 'max-age=31536000; includeSubDomains', 'cross-origin-opener-policy': 'same-origin',
      'permissions-policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()',
      ...(index ? {} : { 'x-robots-tag': 'noindex' }),
    },
  });
}
