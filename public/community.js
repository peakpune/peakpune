// Member events: list approved member events, submit one for review, report a bad one.
// Every string goes in through textContent. No number is printed anywhere: the button opens a chat.
const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const list = $('#member-events-list'), status = $('#member-events-status'), form = $('#plan-form'), formStatus = $('#plan-form-status');
const startedAt = Date.now();
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PIN = '<svg width="14" height="14" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,64a40,40,0,1,0,40,40A40,40,0,0,0,128,64Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,128,128Zm0-112a88.1,88.1,0,0,0-88,88c0,31.4,14.51,64.68,42,96.25a254.19,254.19,0,0,0,41.45,38.3,8,8,0,0,0,9.18,0A254.19,254.19,0,0,0,174,200.25c27.45-31.57,42-64.85,42-96.25A88.1,88.1,0,0,0,128,16Zm0,206c-16.53-13-72-60.75-72-118a72,72,0,0,1,144,0C200,161.23,144.53,209,128,222Z"/></svg>';
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// "Sat 12 Dec · 6:30 am", from the stored date and 24 hour time.
function when(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return date || '';
  const [y, m, d] = date.split('-').map(Number);
  let out = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + ' ' + MONTHS[m - 1];
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) {
    const [h, mi] = time.split(':').map(Number);
    out += ' · ' + (h % 12 === 0 ? 12 : h % 12) + ':' + String(mi).padStart(2, '0') + ' ' + (h < 12 ? 'am' : 'pm');
  }
  return out;
}

function card(ev) {
  const c = el('article', '', 'radar-card member-card');
  const stamp = el('p', '', 'stamp'); stamp.append(el('span', 'MEMBER EVENT', 'pill'));
  const place = el('p', '', 'place'); place.innerHTML = PIN; place.append(document.createTextNode(' ' + (ev.where || 'Pune')));
  const who = ev.name || 'a member';
  const acts = el('div', '', 'acts');
  if (/^https:\/\/wa\.me\/\d{6,15}$/.test(ev.wa || '')) {
    const chat = el('a', 'Message ' + who + ' on WhatsApp', 'primary');
    chat.href = ev.wa; chat.target = '_blank'; chat.rel = 'noopener nofollow ugc'; chat.setAttribute('role', 'button');
    acts.append(chat);
  }
  const share = el('button', 'Share with friends', 'chip'); share.type = 'button';
  share.onclick = async () => {
    const url = 'https://peakpune.com/events/#member-events';
    const text = [who + ' is planning', when(ev.date, ev.time), ev.where].filter(Boolean).join(' · ');
    try {
      if (navigator.share) { await navigator.share({ title: 'Member event', text, url }); share.textContent = 'Shared'; }
      else { await navigator.clipboard.writeText(text + ' ' + url); share.textContent = 'Link copied'; }
    } catch { share.textContent = 'Share with friends'; }
    setTimeout(() => share.textContent = 'Share with friends', 1800);
  };
  acts.append(share);
  // Kept from the plans form: one tap tells the owner a post looks wrong. It does not hide anything by itself.
  const rep = el('button', 'Report', 'chip'); rep.type = 'button';
  rep.onclick = async () => { rep.disabled = true; try { const r = await post('/api/report', { plan_id: ev.id }); rep.textContent = r.ok ? 'Reported' : 'Report'; } catch { rep.disabled = false; } };
  acts.append(rep);
  const foot = el('div', '', 'foot');
  foot.append(el('span', 'Posted by ' + who + (ev.maxPeople ? ' · up to ' + ev.maxPeople + ' people' : '')));
  c.append(stamp, place, el('h3', when(ev.date, ev.time)));
  if (ev.summary) c.append(el('p', ev.summary, 'desc'));
  if (ev.meetingPoint) c.append(el('p', 'Meeting point: ' + ev.meetingPoint, 'note'));
  c.append(foot, acts);
  return c;
}

async function load() {
  if (!list) return;
  try {
    const r = await fetch('/api/plans'); if (!r.ok) throw new Error();
    const { plans } = await r.json();
    list.replaceChildren(...plans.map(card));
    status.textContent = plans.length ? 'Posted by members. Read by a person before it went up, not checked by Peak Pune.' : 'No member events yet. Be the first to post one.';
  } catch { status.textContent = 'Member events are unavailable right now.'; }
}

if (form) form.addEventListener('submit', async (ev) => {
  ev.preventDefault(); formStatus.textContent = '';
  const fd = new FormData(form); fd.set('t', String(startedAt));
  if (!fd.get('name') || !fd.get('whatsapp') || !fd.get('where') || !fd.get('date') || !fd.get('summary')) { formStatus.textContent = 'Please add your name, WhatsApp number, where it is, the date and a line about the plan.'; return; }
  if (!fd.get('consent')) { formStatus.textContent = 'Please tick the box to say this is your own event.'; return; }
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    const r = await fetch('/api/plans', { method: 'POST', body: fd }); const j = await r.json().catch(() => ({}));
    if (r.ok) { form.reset(); formStatus.textContent = 'Thanks. A person will read it before it shows here.'; }
    else formStatus.textContent = r.status === 429 ? 'Too many submissions. Please try again later.' : (j.error ? 'Could not send: ' + j.error : 'Could not send.');
  } catch { formStatus.textContent = 'Could not send. Check your connection.'; }
  btn.disabled = false;
});
load();
