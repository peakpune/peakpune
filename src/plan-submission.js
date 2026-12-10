// Validator for member events: a person posts their own plan and the owner approves it before it shows.
// The WhatsApp number is turned into a chat link here. Only the link is stored, never the number on its own.
import { screenSubmission } from './abuse-guard.js';

export const PLAN_FIELDS = ['name', 'whatsapp', 'where', 'meetingPoint', 'date', 'startTime', 'maxPeople', 'summary'];
export const LIMITS = { name: 40, where: 80, meetingPoint: 140, summary: 400 };
export const MAX_PEOPLE = 30;
export const MIN_FILL_MS = 3000;

const clean = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
// 10+ digit runs (phone numbers) and emails are rejected in the text fields, so no contact details
// get published. The number itself goes in the WhatsApp field, which becomes a chat link.
const hasContact = (s) => /\d[\d\s().-]{8,}\d/.test(s) || /\S+@\S+\.\S+/.test(s);
const isConsent = (v) => v === true || v === 'on' || v === 'true' || v === '1';

// A plain number or a pasted +91 number becomes https://wa.me/<digits>. Anything unusable returns ''.
export function chatLink(number) {
  const digits = String(number ?? '').replace(/[^\d]/g, '');
  if (!digits) return '';
  const full = digits.length === 10 ? '91' + digits : digits.replace(/^0+/, '');
  return /^\d{10,15}$/.test(full) ? 'https://wa.me/' + full : '';
}

export function validatePlan(body, { now = new Date(), startedAt, counters } = {}) {
  const screen = screenSubmission(body, counters ?? { ipCountThisHour: 0, totalEntries: 0 });
  if (!screen.store) return { ok: screen.ok, store: false, status: screen.status, error: screen.error };
  if (startedAt !== undefined && now.getTime() - startedAt < MIN_FILL_MS) return { ok: true, store: false, status: 200 };
  const f = {};
  const errors = [];
  for (const field of PLAN_FIELDS) f[field] = clean(body?.[field]);
  for (const [field, max] of Object.entries(LIMITS)) if (f[field].length > max) errors.push(`${field} too long`);
  for (const field of ['name', 'where', 'date', 'summary']) if (!f[field]) errors.push(`${field} required`);
  if (!isConsent(body?.consent)) errors.push('consent required');
  const wa = chatLink(f.whatsapp);
  if (!f.whatsapp) errors.push('whatsapp required');
  else if (!wa) errors.push('whatsapp is not a usable number');
  for (const field of ['name', 'where', 'meetingPoint', 'summary']) if (hasContact(f[field])) errors.push(`${field} must not contain contact details`);
  if (f.date) {
    const d = new Date(f.date + 'T00:00:00+05:30');
    const today = new Date(now.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || Number.isNaN(d.getTime())) errors.push('date invalid');
    else if (f.date < today) errors.push('date is in the past');
  }
  if (f.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.startTime)) errors.push('startTime invalid');
  let maxPeople = 0;
  if (f.maxPeople) {
    const n = Number(f.maxPeople);
    if (!Number.isInteger(n) || n < 1 || n > MAX_PEOPLE) errors.push(`maxPeople must be a whole number from 1 to ${MAX_PEOPLE}`);
    else maxPeople = n;
  }
  if (errors.length) return { ok: false, store: false, status: 400, errors };
  // The stored row keeps the shared plan columns, so the approval queue and reports work unchanged.
  return { ok: true, store: true, status: 200, plan: {
    title: f.where, date: f.date, time: f.startTime, area: f.where, venue: f.meetingPoint, link: wa,
    organiser: f.name, summary: f.summary, maxPeople, status: 'pending',
  } };
}
