// /grand-tour/: live notices from the police and the organisers, and "does it pass my area?".
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/hinjawadi/g, 'hinjewadi').replace(/sinhagad/g, 'sinhgad').replace(/balgandharva/g, 'balgandharv').replace(/[^a-z0-9]+/g, ' ').trim();
/** Stages that pass a place, with the named places just before and after it. */
export function stagesFor(stages, text) {
  const q = norm(text);
  if (q.length < 3) return [];
  return stages.flatMap((s) => {
    const all = [s.start, ...s.places, s.finish], i = all.findIndex((p) => ` ${norm(p)}`.includes(` ${q}`));
    return i < 0 ? [] : [{ stage: s, place: all[i], before: all[i - 1] ?? null, after: all[i + 1] ?? null }];
  });
}

const $ = (id) => document.getElementById(id);
const data = globalThis.document?.getElementById('gt-data');
if (data) {
  const stages = JSON.parse(data.textContent);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const link = (href, textContent) => el('a', { href, textContent, target: '_blank', rel: 'noopener noreferrer' });
  const day = (iso, time) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', ...(time && { hour: 'numeric', minute: '2-digit' }) });

  const find = () => {
    const text = $('gt-area').value, hits = stagesFor(stages, text), out = $('gt-answer');
    if (text.trim().length < 3) return out.replaceChildren('Type an area, a village or a chowk.');
    if (!hits.length) return out.replaceChildren('That name is not on the official stage maps. The maps name only some places, so check the nearest bigger area too.');
    out.replaceChildren(el('ul', {}, ...hits.map(({ stage: s, place, before, after }) => el('li', {}, el('a', { href: `#stage-${s.n}`, textContent: `Stage ${s.n}, ${s.label}` }), `: ${place}${before ? `, after ${before}` : ' (start)'}${after ? ` and before ${after}` : ' (finish)'}. ${s.start_time ? `The stage starts at ${s.start_time}.` : 'Start time not announced yet.'}`))));
  };
  $('gt-form').addEventListener('submit', (e) => { e.preventDefault(); find(); });
  $('gt-form').hidden = false;

  const item = (n) => { const a = link(n.url, n.title); if (/[\u0900-\u097f]/.test(n.title)) a.lang = 'mr'; return el('li', {}, a, el('span', { className: 'note', textContent: n.date ? ` ${day(n.date)}` : '' })); };
  let last = 0;
  const load = async () => {
    if (Date.now() - last < 6e5) return;
    last = Date.now();
    try {
      const r = await fetch('/api/grand-tour');
      if (!r.ok) throw 0;
      const { checked, police, organisers, notices, pages } = await r.json(), race = notices.filter((n) => n.race), other = notices.filter((n) => !n.race).slice(0, 6);
      const box = $('gt-live'), parts = [el('p', { className: 'note', textContent: `Checked ${day(checked, true)}, India time.` })];
      if (race.length) parts.push(el('h3', { textContent: 'About the race' }), el('ul', {}, ...race.map(item)));
      else parts.push(el('p', { textContent: police ? 'Pune City Police has not published a notice about this race in the last two weeks.' : 'We could not reach the Pune City Police notices just now. Open them with the button below.' }));
      if (other.length) parts.push(el('h3', { textContent: 'Other traffic notices' }), el('ul', {}, ...other.map(item)));
      if (organisers && pages.length) parts.push(el('p', {}, 'The organisers last changed a race page on ', link(pages[0].url, day(pages[0].changed)), '.'));
      box.replaceChildren(...parts);
    } catch { last = Date.now() - 54e4; } // keep what is on the page, try again in a minute
  };
  load();
  setInterval(() => { if (!document.hidden) load(); }, 6e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  for (const s of stages) if (s.date === today) $(`stage-${s.n}`).querySelector('.eyebrow').prepend('Today · ');
}
