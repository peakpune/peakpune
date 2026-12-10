// Biryani party RSVP. Same-origin only, no accounts, no contact details.
// Counts veg and non veg plates separately so the host knows how much to cook.
// Each entry carries a secret so the person who added it can remove it from the same browser.
import { json, sameOrigin, ipHash, rateLimit, readJsonCapped, newId } from './api.js';

export const VEG_PRICE = 101;
export const NONVEG_PRICE = 151;
export const MAX_PLATES = 40;
export const MAX_ENTRIES = 400;
const MAX_BODY = 4 * 1024;

const CREATE = `CREATE TABLE IF NOT EXISTS biryani_rsvp (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  veg INTEGER NOT NULL,
  nonveg INTEGER NOT NULL,
  secret TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ip_hash TEXT NOT NULL
)`;

// Create the table once per isolate: the endpoint works whether or not the migration has run.
let schema = null;
const ensure = (env) => (schema ??= env.DB.prepare(CREATE).run().catch((e) => { schema = null; throw e; }));

const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const plates = (v) => { if (v === undefined || v === null || v === '') return 0; const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= MAX_PLATES ? n : null; };
const honeypot = (body) => typeof body?.website === 'string' && body.website.trim() !== '';

export async function state(env) {
  const rows = (await env.DB.prepare('SELECT id, name, veg, nonveg FROM biryani_rsvp ORDER BY created_at, id LIMIT ' + MAX_ENTRIES).all()).results;
  const veg = rows.reduce((a, r) => a + r.veg, 0);
  const nonveg = rows.reduce((a, r) => a + r.nonveg, 0);
  return { veg, nonveg, plates: veg + nonveg, people: rows.length, cost: veg * VEG_PRICE + nonveg * NONVEG_PRICE, entries: rows };
}

export async function getRsvps(request, env) {
  if (!env.DB) return json({ error: 'unavailable' }, 503);
  await ensure(env);
  return json(await state(env));
}

export async function addRsvp(request, env, now = new Date()) {
  if (!env.DB) return json({ error: 'unavailable' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'bad request' }, 400);
  let body;
  try { body = await readJsonCapped(request, MAX_BODY); } catch (e) {
    return e instanceof RangeError ? json({ error: 'too large' }, 413) : json({ error: 'bad request' }, 400);
  }
  await ensure(env);
  // A filled honeypot is a bot: answer with the real state and store nothing.
  if (honeypot(body)) return json({ ok: true, ...(await state(env)) });
  const name = cleanName(body?.name);
  const veg = plates(body?.veg);
  const nonveg = plates(body?.nonveg);
  if (!name) return json({ error: 'Add a name.' }, 400);
  if (veg === null || nonveg === null) return json({ error: `Plates have to be whole numbers from 0 to ${MAX_PLATES}.` }, 400);
  if (!veg && !nonveg) return json({ error: 'Add at least one plate.' }, 400);
  const hash = await ipHash(request, env);
  if ((await rateLimit(env, hash, now)) > 12) return json({ error: 'That is a lot of entries from here. Try again in a bit.' }, 429);
  const count = (await env.DB.prepare('SELECT COUNT(*) AS c FROM biryani_rsvp').first()).c;
  if (count >= MAX_ENTRIES) return json({ error: 'The list is full. Message Sujay on WhatsApp.' }, 429);
  const id = newId();
  const secret = newId() + newId();
  await env.DB.prepare('INSERT INTO biryani_rsvp (id, name, veg, nonveg, secret, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, name, veg, nonveg, secret, now.getTime(), hash).run();
  return json({ ok: true, id, secret, ...(await state(env)) });
}

export async function removeRsvp(request, env) {
  if (!env.DB) return json({ error: 'unavailable' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const url = new URL(request.url);
  const id = String(url.searchParams.get('id') || '');
  const secret = String(url.searchParams.get('secret') || '');
  if (!id || !secret) return json({ error: 'bad request' }, 400);
  await ensure(env);
  const row = await env.DB.prepare('SELECT secret FROM biryani_rsvp WHERE id = ?').bind(id).first();
  if (!row || row.secret !== secret) return json({ error: 'not found' }, 404);
  await env.DB.prepare('DELETE FROM biryani_rsvp WHERE id = ?').bind(id).run();
  return json({ ok: true, ...(await state(env)) });
}
