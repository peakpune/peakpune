// Per-event pages, markdown copies, a read-only JSON feed and the fitness page.
// Built only from hand-picked radar rows (scripts/radar-picks.json): nothing is pulled from other sites.
import { viewNav, osmLink, areaPath, VIEWS } from './event-views.mjs';
export const FITNESS_PATH = '/events/fitness/';
export const EVENTS_JSON = '/calendar/events.json';
export const EVENTS_MD = '/calendar/events.md';
export const eventPath = (p) => `/events/${p.id}/`;
export const eventMdPath = (p) => `/calendar/${p.id}.md`;
export const isFitness = (p) => p.category === 'fitness';
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');

export function eventPage({ p, SITE_URL, esc, safeUrl, icsPath, STATUS, staleNote }) {
  const [label, tone] = STATUS[p.status];
  const path = eventPath(p);
  const when = p.date;
  const title = `${p.name}, ${when.replace(/,.*$/, '')} | Peak Pune`;
  const description = clip(`${p.desc} ${when}, ${p.venue}. Listed on its source page, checked ${p.checked_at}.`, 158);
  const main = `<div class="hero hero-single"><div><div class="eyebrow">${esc(p.territory)}</div><h1>${esc(p.name)}</h1><p class="lede">${esc(p.desc)}</p></div></div>
<section class="section"><dl class="facts"><div><dt>When</dt><dd>${esc(p.date)}</dd></div><div><dt>Where</dt><dd>${esc(p.venue)}${p.area ? ` · <a href="${areaPath(p.area)}">${esc(p.area)}</a>` : ''}${typeof p.lat === 'number' ? `<br><small><a href="${osmLink(p)}" rel="noopener">Open in OpenStreetMap ↗</a>${p.geo === 'approx' ? ' (approximate spot)' : ''} · <a href="${VIEWS.map}">Plans map</a></small>` : ''}</dd></div><div><dt>Price</dt><dd>${esc(p.price)}</dd></div><div><dt>Status</dt><dd><span class="pill ${tone}">${label}</span><br><small>checked ${esc(p.checked_at)}</small></dd></div></dl>${p.caveat ? `<p class="caveat">${esc(p.caveat)}</p>` : ''}${staleNote(p.checked_at, 'event')}<p class="plan-actions"><a class="chip" href="${esc(safeUrl(p.url))}" rel="noopener">${esc(p.link)} ↗</a><a class="chip" href="${icsPath({ id: `event-${p.id}` })}" download>Add to calendar (.ics)</a><a class="chip" href="${eventMdPath(p)}">Plain text</a></p><p class="note">Picked by hand and read from the linked page. Dates, times and registration can change: confirm there before you go. Peak Pune does not organise this event.</p></section>
<section class="section">${viewNav('', esc)}</section>`;
  const ld = p.status === 'checked' ? [{
    '@type': 'Event', '@id': `${SITE_URL}${path}#event`, name: p.name, description: p.desc, startDate: p.start || p.start_date,
    ...(p.end ? { endDate: p.end } : {}), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: SITE_URL + path, sameAs: safeUrl(p.url),
    location: { '@type': 'Place', name: p.venue, ...(typeof p.lat === 'number' ? { geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon } } : {}), address: { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: 'Pune', addressRegion: 'Maharashtra', addressCountry: 'IN' } },
  }] : [{ '@type': 'WebPage', '@id': SITE_URL + path, url: SITE_URL + path, name: p.name, isPartOf: { '@id': `${SITE_URL}/#site` } }];
  return { path, title, description, main, ld, crumbs: [['Events', '/events/'], [p.name, path]] };
}

export function eventMarkdown(p, SITE_URL) {
  return `# ${p.name}\n\n${p.desc}\n\n- When: ${p.date}\n- Where: ${p.venue}\n- Price: ${p.price}\n- Status: ${p.status === 'checked' ? 'listed on its source page' : 'check registration'}, checked ${p.checked_at}\n- Source: ${p.url}\n- Page: ${SITE_URL}${eventPath(p)}\n${p.caveat ? `\n${p.caveat}\n` : ''}\nPicked by hand. Dates, times and registration can change: confirm on the source page. Peak Pune does not organise this event.\n`;
}

export function eventsIndexMarkdown(live, SITE_URL) {
  return `# What is on in Pune\n\nPeak Pune's short, hand-picked list. It is not an automatic feed and can be empty.\n\n${live.length ? live.map((p) => `- [${p.name}](${SITE_URL}${eventPath(p)}): ${p.date}, ${p.venue}. Source: ${p.url}`).join('\n') : 'Nothing has passed the test yet. The scan continues.'}\n\nMachine-readable: ${SITE_URL}${EVENTS_JSON}\n`;
}

export function eventsFeed(live, allPicks, SITE_URL, safeUrl) {
  return {
    site: SITE_URL,
    note: 'Hand-picked, not an automatic feed. Each row links to its source. Confirm dates and prices on the source.',
    last_checked: allPicks.map((p) => p.checked_at).sort().at(-1) || null,
    count: live.length,
    events: live.map((p) => ({
      id: p.id, name: p.name, category: p.category || 'general', description: p.desc, date_text: p.date, start_date: p.start_date,
      start: p.start || null, end: p.end || null, venue: p.venue, area: p.area || null, address: p.address, lat: p.lat ?? null, lon: p.lon ?? null, location_precision: p.lat == null ? null : p.geo, price: p.price, price_kind: p.price_kind || 'unknown',
      status: p.status === 'checked' ? 'listed-on-source' : 'check-registration', caveat: p.caveat || null,
      source_url: safeUrl(p.url), checked_at: p.checked_at, page: SITE_URL + eventPath(p), ics: `${SITE_URL}/calendar/event-${p.id}.ics`, text: SITE_URL + eventMdPath(p),
    })),
  };
}

export function fitnessMain({ live, esc, cardOf, calendarCards, nav = '' }) {
  const picks = live.filter(isFitness);
  return `<div class="hero hero-single"><div><div class="eyebrow">Run, ride, trek</div><h1>Running, trek and cycling events in Pune</h1><p class="lede">Races, trail runs and treks near Pune that we read from the organiser or registration page. Short on purpose.</p></div></div>${nav}
<section class="section" id="radar"><div class="section-head"><h2>On the radar</h2><p>Picked by hand. Check dates and prices before you go.</p></div><div class="radar-cards">${picks.map(cardOf).join('')}</div><p class="note radar-empty"${picks.length ? ' hidden' : ''}>Nothing has passed the test yet. The scan continues.</p></section>
<section class="section" id="source-calendars"><div class="section-head"><h2>Full calendars from the people who run them</h2><p>These are kept by the organisers. We link to them and do not copy them.</p></div><div class="grid">${calendarCards}</div></section>
<section class="section"><p>Looking for a regular route or a club? See <a href="/outdoors/">running loops and treks</a>, <a href="/enduranceclubs/">endurance clubs</a> and <a href="/meetups/">meetups</a>.</p></section>`;
}

// Calendar page: month grids and a week-by-week list of checked plans. Static HTML, no script.
export const CALENDAR_PATH = '/calendar/';
export const CHECKED_ICS = '/calendar/peak-pune-checked-plans.ics';
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const addD = (d, n) => iso(Date.parse(d + 'T00:00:00Z') + n * DAY);
const dow = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; // Monday = 0
const fmt = (d, o) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', ...o });
const lastDay = (p) => (p.end ? p.end.slice(0, 10) : p.start_date);

export function calendarMain({ plans, now, esc, safeUrl, icsPath }) {
  const today = iso(now + 19800000); // IST
  const days = new Map(); // date -> plans
  for (const p of plans) for (let d = p.start_date; d <= lastDay(p); d = addD(d, 1)) days.set(d, [...(days.get(d) || []), p]);
  const firstM = today.slice(0, 7);
  const lastM = plans.length ? lastDay(plans.reduce((a, b) => (lastDay(b) > lastDay(a) ? b : a))).slice(0, 7) : firstM;
  const months = [];
  for (let m = firstM; m <= lastM && months.length < 4; m = iso(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1)).slice(0, 7)) months.push(m);
  const grid = (m) => {
    const first = `${m}-01`;
    const n = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
    const cells = Array(dow(first)).fill('<td class="cal-pad"></td>');
    for (let i = 1; i <= n; i++) {
      const d = `${m}-${String(i).padStart(2, '0')}`;
      const ps = days.get(d);
      const cls = ['cal-day', ps ? 'has' : '', d === today ? 'today' : ''].filter(Boolean).join(' ');
      cells.push(`<td class="${cls}">${ps ? `<a href="#p-${ps[0].id}" aria-label="${esc(fmt(d, { day: 'numeric', month: 'long' }))}: ${esc(ps.map((p) => p.name).join(', '))}">${i}</a>` : i}</td>`);
    }
    while (cells.length % 7) cells.push('<td class="cal-pad"></td>');
    const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
    return `<div class="cal-month"><h3>${esc(fmt(first, { month: 'long', year: 'numeric' }))}</h3><table><thead><tr>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  };
  // Weeks: the current week, then every later week that holds a plan.
  const weekStart = (d) => addD(d, -dow(d));
  const weeks = new Set([weekStart(today)]);
  for (const p of plans) weeks.add(weekStart(p.start_date));
  const item = (p) => `<article class="cal-plan" id="p-${esc(p.id)}"><p class="rmeta">${esc(p.territory)}<span class="rdate">${esc(p.date)}</span></p><h4><a href="${eventPath(p)}">${esc(p.name)}</a></h4><p class="venue">${esc(p.venue)}</p><p class="plan-actions"><a class="chip" href="${esc(safeUrl(p.url))}" rel="noopener">${esc(p.link)} ↗</a><a class="chip" href="${icsPath({ id: `event-${p.id}` })}" download>Add to calendar (.ics)</a></p></article>`;
  const weekBlock = (w) => {
    const end = addD(w, 6);
    const ps = plans.filter((p) => p.start_date <= end && lastDay(p) >= w).sort((a, b) => a.start_date.localeCompare(b.start_date));
    const label = `${fmt(w, { day: 'numeric', month: 'short' })} to ${fmt(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
    return `<div class="cal-week"><h3>${w === weekStart(today) ? 'This week' : 'Week of ' + esc(fmt(w, { day: 'numeric', month: 'short' }))}<small>${esc(label)}</small></h3>${ps.length ? ps.map((p) => (p.start_date < w ? `<p class="note"><a href="#p-${esc(p.id)}">${esc(p.name)}</a> continues from an earlier day.</p>` : item(p))).join('') : '<p class="note">Nothing checked yet this week.</p>'}</div>`;
  };
  return `<div class="hero hero-single"><div><div class="eyebrow">Calendar</div><h1>Pune plans calendar</h1><p class="lede">Plans we have read from their own source page, by month and by week. Short on purpose. Dates change, so confirm on the source before you go.</p></div></div>
<nav class="chips jump" aria-label="On this page"><a class="chip" href="#weeks">Week by week</a><a class="chip" href="#months">Months</a><a class="chip" href="#subscribe">Subscribe</a></nav>${viewNav(CALENDAR_PATH, esc)}
<section class="section" id="weeks"><div class="section-head"><h2>Week by week</h2><p>${plans.length ? `${plans.length} checked plan${plans.length === 1 ? '' : 's'}.` : 'No checked plans right now.'}${plans.length ? ` <a href="${CHECKED_ICS}" download>Download every checked plan (.ics)</a>.` : ''}</p></div>${[...weeks].sort().map(weekBlock).join('')}<p class="note">Only plans marked as listed on their source appear here. Plans that still need a registration check stay on the <a href="/events/">events page</a>. This is not an automatic feed.</p></section>
<section class="section" id="subscribe"><div class="section-head"><h2>Subscribe</h2><p>Add one calendar and new checked plans show up by themselves. Plans that have passed drop off. It refreshes once a day and only holds plans checked against their source.</p></div><p class="cal-sub"><a class="chip" href="webcal://peakpune.com${CHECKED_ICS}">Open in your calendar app</a><a class="chip" href="https://calendar.google.com/calendar/r?cid=webcal://peakpune.com${CHECKED_ICS}" rel="noopener">Add to Google Calendar</a></p><p class="note">Feed address: https://peakpune.com${CHECKED_ICS}</p></section>
<section class="section" id="months"><div class="section-head"><h2>Months</h2><p>Highlighted days have a checked plan. Tap a day to jump to it.</p></div><div class="cal-months">${months.map(grid).join('')}</div></section>`;
}
