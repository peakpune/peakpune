// Validators for meetups (/cal/). Pure functions, no storage or network.
// A meetup is a host name, what, when, where and a few settings. An RSVP is a name and an answer.
// No email, phone or other contact detail is accepted in any text field: names are shown on the page.

export const KINDS = ['Coffee', 'Trek', 'Run', 'Cycling', 'Book club', 'College', 'Office outing', 'Food', 'Games', 'Other'];
export const LIST = ['everyone', 'participants', 'host']; // who can see attendee names
export const ACCESS = ['public', 'unlisted', 'invite'];
export const ANSWERS = ['yes', 'maybe', 'no'];
export const LIMITS = { title: 80, host: 40, place: 120, description: 1500, info: 800, name: 40, update: 500, maps: 300 };
export const MAX_PEOPLE = 500, MAX_DAYS_AHEAD = 365, MIN_FILL_MS = 3000;
const MAPS_HOSTS = ['maps.app.goo.gl', 'goo.gl', 'maps.google.com', 'www.google.com', 'google.com', 'www.google.co.in', 'google.co.in'];

const line = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
// Multi-line fields keep line breaks (collapsed to at most one blank line) but no other control characters.
const text = (v) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
export const hasContact = (s) => /\d[\d\s().-]{8,}\d/.test(s) || /\S+@\S+\.\S+/.test(s) || /(^|\s)@\w/.test(s);
export const istDate = (now) => new Date(now.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

export function isMapsLink(s) {
  let u; try { u = new URL(s); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || !MAPS_HOSTS.includes(u.hostname)) return false;
  return u.hostname.endsWith('goo.gl') ? (u.hostname === 'maps.app.goo.gl' || u.pathname.startsWith('/maps')) : (u.hostname === 'maps.google.com' || u.pathname.startsWith('/maps'));
}

export function validateMeetup(body, { now = new Date() } = {}) {
  const errors = [];
  const m = {
    title: line(body?.title), host: line(body?.host), kind: line(body?.kind), date: line(body?.date), time: line(body?.time),
    place: line(body?.place), maps: line(body?.maps), description: text(body?.description), info: text(body?.info),
    list: line(body?.list) || 'everyone', access: line(body?.access) || 'unlisted',
  };
  const need = (k, label, min = 1) => { if (m[k].length < min) errors.push(`${label} required`); else if (m[k].length > LIMITS[k]) errors.push(`${label} is too long (${LIMITS[k]} characters at most)`); };
  need('title', 'name of the meetup', 3); need('host', 'your name'); need('place', 'place');
  for (const [k, label] of [['description', 'description'], ['info', 'extra info']]) if (m[k].length > LIMITS[k]) errors.push(`${label} is too long (${LIMITS[k]} characters at most)`);
  for (const [k, label] of [['title', 'name'], ['host', 'your name'], ['place', 'place'], ['description', 'description'], ['info', 'extra info']]) if (hasContact(m[k])) errors.push(`${label} must not contain a phone number, email or handle`);
  if (!KINDS.includes(m.kind)) errors.push('type invalid');
  if (!LIST.includes(m.list)) errors.push('attendee list setting invalid');
  if (!ACCESS.includes(m.access)) errors.push('access setting invalid');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)) errors.push('time invalid');
  const today = istDate(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date) || new Date(m.date + 'T00:00:00Z').toISOString().slice(0, 10) !== m.date) errors.push('date invalid');
  else if (m.date < today) errors.push('date is in the past');
  else if ((new Date(m.date + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 86400000 > MAX_DAYS_AHEAD) errors.push('date is more than a year away');
  if (m.maps && (m.maps.length > LIMITS.maps || !isMapsLink(m.maps))) errors.push('map link must be a Google Maps link');
  const raw = String(body?.max ?? '').trim();
  m.max = raw === '' || raw === '0' ? 0 : Number(raw);
  if (!Number.isInteger(m.max) || m.max < 0 || (m.max > 0 && m.max < 2) || m.max > MAX_PEOPLE) errors.push(`limit must be empty or 2 to ${MAX_PEOPLE}`);
  return errors.length ? { ok: false, errors } : { ok: true, meetup: m };
}

export function validateRsvp(body) {
  const name = line(body?.name), answer = line(body?.answer);
  const errors = [];
  if (!name) errors.push('your name required'); else if (name.length > LIMITS.name) errors.push(`name is too long (${LIMITS.name} characters at most)`);
  if (hasContact(name)) errors.push('name must not contain a phone number, email or handle');
  if (!ANSWERS.includes(answer)) errors.push('pick yes, maybe or no');
  return errors.length ? { ok: false, errors } : { ok: true, name, answer };
}

export function validateUpdate(body) {
  const t = text(body?.text);
  if (!t) return { ok: false, errors: ['update is empty'] };
  if (t.length > LIMITS.update) return { ok: false, errors: [`update is too long (${LIMITS.update} characters at most)`] };
  if (hasContact(t)) return { ok: false, errors: ['update must not contain a phone number, email or handle'] };
  return { ok: true, text: t };
}

// Who is in. "Yes" answers fill the places in the order people said yes; the rest wait, and move up
// by themselves when someone drops out or the host raises the limit. No stored waitlist to go stale.
export function standing(rsvps, max) {
  const yes = rsvps.filter((r) => r.answer === 'yes').sort((a, b) => a.yes_at - b.yes_at || a.created_at - b.created_at);
  const place = new Map(yes.map((r, i) => [r.id, max > 0 && i >= max ? i - max + 1 : 0])); // 0 = has a place, n = n-th on the waitlist
  const count = (a) => rsvps.filter((r) => r.answer === a).length;
  const confirmed = max > 0 ? Math.min(yes.length, max) : yes.length;
  return { place, counts: { yes: confirmed, waitlist: yes.length - confirmed, maybe: count('maybe'), no: count('no') } };
}
