// Meetups (/cal/): make a meetup; on a meetup page, answer, see who is coming, and run it with the host link.
// Secrets (the host link, each person's RSVP link) live in this browser's localStorage and in the #fragment of the
// private links, so they never reach the server in a URL. Everything shown goes through textContent.
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const KEY = 'pp-cal';
const store = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const keep = (id, k, v) => { try { const s = store(); s[id] = { ...s[id], [k]: v }; localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: the private link still works */ } };
const say = (node, msg) => { if (node) node.textContent = msg; };
const startedAt = Date.now();
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (date, time) => { const d = new Date(date + 'T00:00:00Z'), [h, m] = time.split(':').map(Number); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

async function send(url, body, token) {
  const form = body instanceof FormData;
  const r = await fetch(url, { method: 'POST', headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { 'x-cal-token': token } : {}) }, body: form ? body : JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ? data.error.charAt(0).toUpperCase() + data.error.slice(1) + '.' : 'Something went wrong. Try again.');
  return data;
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { window.prompt('Copy this link', text); }
}
const button = (text, onclick, cls = 'chip') => { const b = el('button', text, cls); b.type = 'button'; b.onclick = onclick; return b; };
const row = (...kids) => { const p = el('p', null, 'cal-row'); p.append(...kids); return p; };
const waLink = (text) => { const a = el('a', 'Share on WhatsApp', 'chip'); a.href = 'https://wa.me/?text=' + encodeURIComponent(text); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

const view = $('#cal-view');
if (view.hidden) create(); else meetup();

function create() {
  const form = $('#cal-form'), status = $('#cal-form-status');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const fd = new FormData(form); fd.set('t', String(startedAt));
    if (!fd.get('image')?.size) fd.delete('image');
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; say(status, 'Making your meetup...');
    try {
      const d = await send('/api/cal', fd);
      if (!d.id) { say(status, 'Thanks.'); return; }
      keep(d.id, 'host', d.host);
      location.href = `/cal/${d.id}${d.invite ? `?i=${d.invite}` : ''}`;
    } catch (e) { say(status, e.message); btn.disabled = false; }
  });
}

async function meetup() {
  const id = view.dataset.id, gate = view.dataset.gate;
  if (!id) return;
  // A private link carries its secret in the #fragment: keep it here, then drop it from the address bar
  // so a link copied from the browser to share never carries it.
  const frag = new URLSearchParams(location.hash.slice(1));
  for (const k of ['host', 'me']) if (frag.get(k)) keep(id, k, frag.get(k));
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  const mine = store()[id] || {};
  const token = mine.host || mine.me;
  wireReport(id);
  if (gate === 'gone' || (gate && !token)) return;
  const r = await fetch(`/api/cal/${id}${location.search}`, { headers: token ? { 'x-cal-token': token } : {} });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return;
  // Someone with a private link opened an invite-only meetup without the invite code: reload with it so the details show.
  if (gate === 'invite' && d.invite) { location.replace(`/cal/${id}?i=${d.invite}`); return; }
  people(d, mine);
  answer(d, mine);
  if (d.role === 'host') host(d, mine);
}

function people(d, mine) {
  const box = $('#cal-people'); if (!box) return;
  if (!d.people) { box.replaceChildren(el('p', d.list === 'host' ? 'Only the host can see who has answered.' : 'Answer to see who else is coming.', 'note')); return; }
  if (!d.people.length) { box.replaceChildren(el('p', 'No answers yet. Be the first.', 'note')); return; }
  const pick = { yes: (p) => p.answer === 'yes' && !p.wait, wait: (p) => p.answer === 'yes' && p.wait, maybe: (p) => p.answer === 'maybe', no: (p) => p.answer === 'no' };
  const groups = [['yes', 'Coming'], ['wait', 'On the waitlist'], ['maybe', 'Maybe'], ['no', "Can't make it"]];
  box.replaceChildren(...groups.flatMap(([k, label]) => {
    const list = d.people.filter(pick[k]).sort((a, b) => a.wait - b.wait);
    if (!list.length) return [];
    const sec = el('div', null, 'cal-group'), ul = el('ul');
    sec.append(el('h3', `${label} (${list.length})`), ul);
    for (const p of list) {
      const li = el('li', p.name + (p.you ? ' (you)' : ''));
      if (d.role === 'host') li.append(' ', button('Remove', async () => {
        if (!confirm(`Remove ${p.name}? Their private link stops working for this meetup.`)) return;
        try { await send(`/api/cal/${d.id}/host`, { action: 'remove', rsvp: p.id }, mine.host); location.reload(); } catch (e) { alert(e.message); }
      }));
      ul.append(li);
    }
    return [sec];
  }));
}

function answer(d, mine) {
  const f = $('#cal-rsvp'); if (!f) return;
  const status = $('#cal-rsvp-status'), btn = f.querySelector('button[type=submit]');
  if (d.removed) { f.replaceWith(el('p', 'The host removed you from this meetup.', 'note')); return; }
  if (d.you) {
    f.elements.name.value = d.you.name;
    f.querySelector(`input[name=answer][value=${d.you.answer}]`).checked = true;
    btn.textContent = 'Change my answer';
    say(status, d.you.answer === 'yes' ? (d.you.wait ? `You are number ${d.you.wait} on the waitlist. You move up when someone drops out or the host adds places.` : 'You are coming.') : d.you.answer === 'maybe' ? 'You said maybe.' : "You said you can't make it.");
    const link = `${location.origin}/cal/${d.id}${d.invite ? `?i=${d.invite}` : ''}#me=${mine.me}`;
    f.append(row(el('span', 'Your private link to change your answer from another phone: '), button('Copy my link', (e) => copy(link, e.target))));
  } else if (d.max && d.counts.yes >= d.max) say(status, 'All places are taken. If you say yes, you go on the waitlist.');
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!f.reportValidity()) return;
    const fd = new FormData(f);
    btn.disabled = true; say(status, 'Sending...');
    try {
      const res = await send(`/api/cal/${d.id}/rsvp${location.search}`, { name: fd.get('name'), answer: fd.get('answer'), website: fd.get('website'), token: mine.me }, mine.host);
      if (res.token) keep(d.id, 'me', res.token);
      location.reload();
    } catch (e) { say(status, e.message); btn.disabled = false; }
  });
}

function host(d, mine) {
  const box = $('#cal-host') || view.appendChild(el('div'));
  box.className = 'section cal-host';
  const share = `${location.origin}/cal/${d.id}${d.invite ? `?i=${d.invite}` : ''}`, hostLink = `${share}#host=${mine.host}`;
  const act = (body, question) => async () => {
    if (question && !confirm(question)) return;
    try { await send(`/api/cal/${d.id}/host`, body, mine.host); location.reload(); } catch (e) { alert(e.message); }
  };
  box.replaceChildren(el('h2', 'You are the host'));
  if (d.access === 'public' && !d.approved) box.append(el('p', 'Public: the link works now, and the page shows in search once Peak Pune has checked it.', 'note'));
  if (d.reports) box.append(el('p', `${d.reports} ${d.reports === 1 ? 'person has' : 'people have'} reported this meetup. Peak Pune will take a look.`, 'stale'));
  box.append(
    row(el('strong', 'Share link: '), el('code', share), ' ', button('Copy', (e) => copy(share, e.target)), ' ', waLink(`${d.title}, ${when(d.date, d.time)}. Are you coming? ${share}`)),
    row(el('strong', 'Your host link (keep it secret, it is the only key): '), button('Copy host link', (e) => copy(hostLink, e.target))),
    row(d.status === 'cancelled' ? button('Reopen the meetup', act({ action: 'reopen' })) : button('Cancel the meetup', act({ action: 'cancel' }, 'Cancel this meetup? Everyone who opens the link will see it is cancelled.')),
      ...(d.access === 'invite' ? [' ', button('Make a new invite link', act({ action: 'invite' }, 'The current invite link stops working for anyone who has not answered yet. Continue?'))] : [])),
  );

  // Updates show at the top of the meetup page for everyone with access, newest first.
  box.append(el('h3', 'Post an update'));
  const up = el('form', null, 'plan-form'), ta = el('textarea');
  ta.name = 'text'; ta.maxLength = 500; ta.rows = 3; ta.required = true; ta.setAttribute('aria-label', 'Update for everyone');
  const lab = el('label', null, 'full'); lab.append(el('span', 'Everyone who opens the link sees it at the top of the page'), ta);
  up.append(lab, Object.assign(el('button', 'Post update', 'primary'), { type: 'submit' }));
  up.onsubmit = (ev) => { ev.preventDefault(); if (up.reportValidity()) act({ action: 'announce', text: ta.value })(); };
  box.append(up);
  for (const u of d.updates) box.append(row(el('span', u.text), ' ', waLink(`${d.title}: ${u.text} ${share}`), ' ', button('Delete', act({ action: 'unannounce', update: u.id }, 'Delete this update?'))));

  // Edit: the same form as "Make a meetup", filled in.
  const det = el('details'), ed = $('#cal-form').cloneNode(true);
  ed.id = 'cal-edit'; ed.querySelector('#cal-form-status').id = 'cal-edit-status';
  for (const [k, v] of Object.entries({ title: d.title, kind: d.kind, host: d.host, date: d.date, time: d.time, place: d.place, maps: d.maps, description: d.description, info: d.info, max: d.max || '', list: d.list, access: d.access })) ed.elements[k].value = v;
  ed.querySelector('button[type=submit]').textContent = 'Save changes';
  if (d.image) { const l = el('label', null, 'check'); const cb = el('input'); cb.type = 'checkbox'; cb.name = 'remove_image'; cb.value = '1'; l.append(cb, ' Remove the cover image'); ed.querySelector('button[type=submit]').before(l); }
  ed.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!ed.reportValidity()) return;
    const fd = new FormData(ed); fd.set('action', 'edit');
    if (!fd.get('image')?.size) fd.delete('image');
    try { await send(`/api/cal/${d.id}/host`, fd, mine.host); location.reload(); } catch (e) { say($('#cal-edit-status'), e.message); }
  });
  det.append(el('summary', 'Edit the details, limit or settings'), ed);
  box.append(det);
}

function wireReport(id) {
  const b = $('#cal-report'); if (!b) return;
  b.onclick = async () => {
    if (!confirm('Report this meetup to Peak Pune? Use this for spam, scams or anything unsafe.')) return;
    b.disabled = true;
    try { await send(`/api/cal/${id}/report`, {}); say($('#cal-report-status'), 'Thanks. Peak Pune will take a look.'); } catch (e) { say($('#cal-report-status'), e.message); b.disabled = false; }
  };
}
