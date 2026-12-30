// /grand-tour/: how to watch the Pune Grand Tour 2027. Facts come from data/grand-tour/stages.json; live notices from /api/grand-tour.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GT_PATH = '/grand-tour/';
export const GT_TITLE = 'Pune Grand Tour 2027: where to watch, route and roads';
export const GT_DESCRIPTION = 'Where to watch the Pune Grand Tour from 26 to 31 January 2027: all six stage routes, how to reach each spot, and live traffic police notices.';
const ORG = 'https://punegrandtour.in/', GUIDE_3D = 'https://pune-grand-tour-cycling.vercel.app/', LAST = 'https://daijiworld.com/news/newsDisplay?newsID=1304024';
const POLICE = [['Pune City Police notices', 'https://punepolice.gov.in/police-corner/press-release'], ['Pimpri-Chinchwad Police on X', 'https://x.com/PCcitypolice'], ['Pune Rural Police on X', 'https://x.com/puneruralpolice']];
const label = (s) => `${s.day.slice(0, 3)} ${Number(s.date.slice(8))} Jan`;
// The organisers' 2026 timetable works out to about 36 to 40 km an hour.
export const rideTime = (km) => [40, 36].map((speed) => { const m = Math.round((km / speed) * 60 / 5) * 5; return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; });
const clock = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const maps = (to) => `https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encodeURIComponent(`${to}, Pune, Maharashtra`)}`;
const calendar = (s) => `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `Pune Grand Tour, stage ${s.n}`, dates: `${s.date.replaceAll('-', '')}/${new Date(Date.parse(s.date) + 864e5).toISOString().slice(0, 10).replaceAll('-', '')}`, details: `${s.start} to ${s.finish}. Check the time first: https://peakpune.com${GT_PATH}`, location: s.finish })}`;

export const GT_FAQ = (stages) => {
  const none = stages.every((s) => !s.start_time);
  return [
    ['When is the Pune Grand Tour 2027?', 'It runs from Tuesday 26 January to Sunday 31 January 2027, with one stage each day.'],
    ['What time does each stage start?', none ? 'The organisers have not published start times yet. Their schedule page still lists the January 2026 times, which are for a different and shorter route.' : 'The published start time is on each stage above. Stages without one have not been announced.'],
    ['Which roads will be closed?', 'The police publish closures close to race day. Open the live notices on this page and check again the evening before.'],
    ['Where is the best place to watch in Pune city?', 'Sunday 31 January on JM Road, Aundh or University Chowk. The official map shows two closing laps there, so the riders come past more than once.'],
    ['Which stages pass through Pune city?', 'Stage 1 leaves from Camp and passes Kondhwa. Stage 6 comes through Aundh, Kothrud, Sarasbaug and Shaniwar Wada to JM Road.'],
  ];
};

export function gtMain({ stages, checked_at }) {
  const names = [...new Set(stages.flatMap((s) => [s.start, ...s.places, s.finish]))].sort();
  const card = (s) => { const [fast, slow] = rideTime(s.km); return `<article class="card gt-stage" id="stage-${s.n}"><div class="inner"><span class="eyebrow">Stage ${s.n} · ${esc(s.day)} ${Number(s.date.slice(8))} January</span><h3>${esc(s.start)} to ${esc(s.finish)}</h3>
<p><strong>Starts:</strong> ${s.start_time ? clock(s.start_time) : 'time not announced yet'}<br><strong>Distance:</strong> ${s.km} km, with ${s.climb_m.toLocaleString('en-IN')} m of climbing<br><strong>Riding time:</strong> about ${fast} to ${slow} (our estimate)</p>
<h4>Where to stand and how to get there</h4><ul class="gt-spots">${s.see.map((x) => `<li><strong>${esc(x.spot)}.</strong> ${esc(x.why)} ${esc(x.go)} <a href="${esc(maps(x.spot))}">Directions to ${esc(x.spot)}</a></li>`).join('')}</ul>
<details><summary>Full route, in order (${s.places.length + 2} places)</summary><ol class="gt-line">${[s.start, ...s.places, s.finish].map((p) => `<li>${esc(p)}</li>`).join('')}</ol></details>
<p class="actions"><a class="chip" href="${esc(s.map)}">Official map, stage ${s.n}</a> <a class="chip" href="${esc(calendar(s))}">Add stage ${s.n} to calendar</a></p></div></article>`; };
  return `<style>
.gt-stages{display:grid;gap:var(--s5)}.gt-stage{scroll-margin-top:96px}
.gt-spots{display:grid;gap:var(--s3);margin-top:var(--s2);padding-left:var(--s5)}
.gt-stage summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center}
.gt-line{list-style:none;margin:0;padding:0;columns:3 200px}.gt-line li{position:relative;break-inside:avoid;padding:var(--s1) 0 var(--s1) var(--s6)}
.gt-line li::before{content:'';position:absolute;left:7px;top:0;bottom:0;width:4px;background:var(--brick)}
.gt-line li::after{content:'';position:absolute;left:1px;top:10px;width:16px;height:16px;border:3px solid var(--ink);border-radius:50%;background:var(--white)}
.gt-line li:first-child::after{background:var(--sage)}.gt-line li:last-child::after{background:var(--haldi)}
#gt-live{border:3px solid var(--ink);border-radius:var(--r-card);background:var(--white);padding:var(--s5)}#gt-live li,#gt-answer li{padding:var(--s2) 0}
</style>
<section class="hero"><h1>Pune Grand Tour 2027: how to watch</h1><p class="lede">Six days of international cycling, 26 to 31 January. Find your spot, how to reach it, and which roads to avoid.</p></section>
<nav class="chips" aria-label="On this page"><a class="chip" href="#live">Police notices</a><a class="chip" href="#near">Does it pass my area?</a>${stages.map((s) => `<a class="chip" href="#stage-${s.n}">${label(s)}</a>`).join('')}</nav>
<section class="section" id="live"><div class="section-head"><h2>Traffic police notices</h2><p>Read straight from Pune City Police and the race organisers, and refreshed about every ten minutes.</p></div>
<div id="gt-live" role="status"><p>${stages.some((s) => s.start_time) ? 'Published start times are on the stages below.' : `When we checked on ${Number(checked_at.slice(8))} ${new Date(checked_at).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })}, no start times or race-day road closures had been published.`} Open the official pages below for the latest.</p></div>
<p class="actions">${POLICE.map(([t, u]) => `<a class="chip" href="${u}">${t}</a>`).join(' ')} <a class="chip" href="${ORG}">Race organisers</a></p>
<p class="note">The live list covers Pune City Police only. Most of stages 2 to 5, and the start of stage 6, are outside the city, so check the other two forces for those.</p></section>
<section class="section" id="near"><div class="section-head"><h2>Does it pass my area?</h2></div>
<form class="plan-form" id="gt-form" hidden><label><span>Area, village or chowk</span><input id="gt-area" list="gt-names" autocomplete="off" placeholder="Aundh"></label><datalist id="gt-names">${names.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist><p class="actions full"><button class="primary" type="submit">Check</button></p></form>
<div id="gt-answer" aria-live="polite"></div><noscript><p>Open the full route under each stage below.</p></noscript></section>
<section class="section" id="stages"><div class="section-head"><h2>The six stages</h2><p>Dates, places and distances are from the organisers' official maps, checked on ${esc(checked_at)}. Where to stand is our suggestion.</p></div><div class="gt-stages">${stages.map(card).join('\n')}</div></section>
<section class="section" id="plan"><div class="section-head"><h2>Before you go</h2></div><ul class="gt-spots"><li><strong>Expect long closures.</strong> For the opening day in January 2026, central roads such as FC Road and JM Road were reported <a href="${LAST}">closed from 9 am to 6 pm</a>, and many buses were cut or diverted. That was last year, not this year's plan.</li><li><strong>Use the Metro in the city.</strong> Check trains in our <a href="/PuneMetroguide/">Metro guide</a>, and pick your side of the road before it closes.</li><li><strong>Riders come fast and close together.</strong> Stay behind the barriers, keep children and dogs well back, and do not step out for a photo.</li><li><strong>Pick one spot.</strong> You will not be able to drive ahead of the race.</li><li><strong>In an emergency,</strong> call <a href="tel:112">112</a>.</li></ul>
<p class="note">Riding times assume 36 to 40 km an hour, the pace in the organisers' 2026 timetable. Peak Pune does not run this race.</p></section>
<section class="section" id="ride"><div class="section-head"><h2>See the route in 3D</h2></div><p>This separate, unofficial guide lets you follow every stage in 3D and see the roads to avoid.</p><p class="actions"><a class="primary" href="${GUIDE_3D}">Open the 3D route guide</a></p></section>
<section class="section" id="faq"><div class="section-head"><h2>Questions</h2></div>${GT_FAQ(stages).map(([q, a]) => `<details class="faq-item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<script type="application/json" id="gt-data">${JSON.stringify(stages.map((s) => ({ n: s.n, date: s.date, label: label(s), start: s.start, finish: s.finish, places: s.places, start_time: s.start_time && clock(s.start_time) }))).replace(/</g, '\\u003c')}</script>`;
}
export const gtLd = (site, { stages }) => { const at = (s) => (s.start_time ? `${s.date}T${s.start_time}:00+05:30` : s.date), where = (name) => ({ '@type': 'Place', name, address: { '@type': 'PostalAddress', addressRegion: 'Maharashtra', addressCountry: 'IN' } }), organizer = { '@type': 'Organization', name: 'Bajaj Pune Grand Tour', url: ORG }; return [{ '@type': 'SportsEvent', '@id': `${site}${GT_PATH}#event`, name: 'Bajaj Pune Grand Tour 2027', sport: 'Road cycling', startDate: at(stages[0]), endDate: stages.at(-1).date, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', description: GT_DESCRIPTION, url: site + GT_PATH, location: where('Pune district'), organizer, subEvent: stages.map((s) => ({ '@type': 'SportsEvent', name: `Pune Grand Tour 2027, stage ${s.n}`, startDate: at(s), endDate: s.date, url: `${site}${GT_PATH}#stage-${s.n}`, location: where(s.start), organizer })) }]; };
