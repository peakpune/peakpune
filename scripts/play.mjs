// Three pages: /one-day-in-pune/ (a 3D slot machine that rolls a day out), /tools/ (everything interactive) and /food-check/ (check a food business).
// Madhur's "Pune places to avoid" gave us the push to make something playful. The idea, drawings, data and code here are our own, and every page credits it.
import { readFileSync } from 'node:fs';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GO_PATH = '/one-day-in-pune/', TOOLS_PATH = '/tools/', FOOD_PATH = '/food-check/';
export const GO_TITLE = 'One day in Pune: pull the lever, get a day plan | Peak Pune';
export const GO_DESCRIPTION = 'A 3D day machine for Pune. Pull the lever for a one-day plan: breakfast, sights, lunch, a treat and an evening, picked from hundreds of real places.';
export const TOOLS_TITLE = 'Free Pune tools: maps, metro planner, ward finder | Peak Pune';
export const TOOLS_DESCRIPTION = 'Every free tool for Pune in one place: metro planner, 3D fort map, best time to run, ward finder, meetup planner, food licence check and more. No sign-up.';
export const FOOD_TITLE = 'Is this Pune restaurant safe? Check its food licence | Peak Pune';
export const FOOD_DESCRIPTION = 'How to check a Pune restaurant\'s FSSAI licence, see reported FDA action, and complain about a dirty kitchen. Steps and official links in one place.';
const AVOID = 'https://pune-places-to-avoid.vercel.app/', WATCH = 'https://foodsafety.indiafoodnetwork.in/', FOSCOS = 'https://foscos.fssai.gov.in/', COMPLAIN = 'https://complaints.mahafda.in/';
export const MADHUR = `<a href="${AVOID}">Pune places to avoid</a> by Madhur`;

const S = 'stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const book = `<path d="M12 12h36a5 5 0 0 1 5 5v36H17a5 5 0 0 1-5-5z" fill="var(--brick)" ${S}/><path d="M12 48a5 5 0 0 1 5-5h36v10H17a5 5 0 0 1-5-5z" fill="#fff" ${S}/><rect x="19" y="20" width="27" height="18" rx="4" fill="#fff"/>`;
const frame = `<rect x="8" y="12" width="48" height="42" rx="4" fill="var(--haldi)" ${S}/><rect x="15" y="19" width="34" height="28" fill="#fff" ${S}/>`;
const bowl = `<path d="M22 16q-4-5 0-9M32 16q-4-5 0-9M42 16q-4-5 0-9" fill="none" ${S}/><ellipse cx="32" cy="26" rx="25" ry="7" fill="var(--haldi)" ${S}/><path d="M7 26c0 18 9 30 25 30s25-12 25-30c-6 9-44 9-50 0z" fill="var(--white)" ${S}/>`;
const ART = {
  heritage: `<path d="M8 56V20h8v-8h8v8h5v-8h8v8h5v-8h8v8h6v36z" fill="var(--clay)" ${S}/><path d="M26 56v-5a6 6 0 0 1 12 0v5" fill="var(--ink)"/>`,
  temple: `<path d="M32 4v8M32 4l8 3-8 3" fill="var(--brick)" ${S}/><path d="M32 12c10 6 16 16 17 26H15c1-10 7-20 17-26z" fill="var(--haldi)" ${S}/><rect x="10" y="38" width="44" height="18" rx="2" fill="var(--white)" ${S}/><path d="M27 56V46h10v10" fill="var(--ink)"/>`,
  museum: `<path d="M6 24L32 8l26 16z" fill="var(--brick)" ${S}/><rect x="10" y="24" width="44" height="32" fill="#fff" ${S}/><path d="M17 24v32M47 24v32" ${S}/>`,
  bookstore: book, archive: `<circle cx="32" cy="32" r="25" fill="var(--sage)" ${S}/><g fill="#fff" ${S}><circle cx="32" cy="15" r="4"/><circle cx="16" cy="25" r="4"/><circle cx="48" cy="25" r="4"/></g>`,
  gallery: frame, 'cultural-centre': frame,
  cafe: `<path d="M24 14q-4-5 0-9M36 14q-4-5 0-9" fill="none" ${S}/><path d="M48 26h5a7 7 0 0 1 0 15h-6" fill="none" ${S}/><path d="M9 20h40v22a13 13 0 0 1-13 13H22A13 13 0 0 1 9 42z" fill="var(--clay)" ${S}/>`,
  restaurant: bowl, planetarium: `<path d="M8 40a24 24 0 0 1 48 0z" fill="var(--haldi)" ${S}/><rect x="8" y="40" width="48" height="15" fill="#fff" ${S}/><path d="M50 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff" ${S}/>`,
  cinema: `<path d="M14 24h36l-5 33H19z" fill="#fff" ${S}/><path d="M24 24l2 33M40 24l-2 33" stroke="var(--brick)" stroke-width="5"/><path d="M14 24h36l-5 33H19z" fill="none" ${S}/><path d="M12 24a7 7 0 0 1 6-11 8 8 0 0 1 14-3 8 8 0 0 1 14 3 7 7 0 0 1 6 11z" fill="var(--haldi)" ${S}/><circle cx="32" cy="40" r="11" fill="#fff"/>`,
  theatre: `<path d="M10 10h44v18c0 16-10 28-22 28S10 44 10 28z" fill="var(--brick)" ${S}/><path d="M17 20q6-5 11 0M36 20q6-5 11 0" fill="none" ${S}/><circle cx="24" cy="28" r="6" fill="#fff"/><circle cx="40" cy="28" r="6" fill="#fff"/><circle cx="24" cy="28" r="2.6"/><circle cx="40" cy="28" r="2.6"/><path d="M22 40q10 10 20 0z" fill="#fff" ${S}/>`,
  market: `<path d="M12 24h40l-4 32H16z" fill="var(--haldi)" ${S}/><path d="M22 24v-6a10 10 0 0 1 20 0v6" fill="none" ${S}/>`,
  bar: `<path d="M46 26h7a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5h-7" fill="none" ${S}/><path d="M12 20h34v36H12z" fill="var(--haldi)" ${S}/><path d="M12 24a7 7 0 0 1 3-13 9 9 0 0 1 15-3 8 8 0 0 1 14 5 6 6 0 0 1 2 11z" fill="#fff" ${S}/>`,
  sweets: `<circle cx="32" cy="34" r="23" fill="var(--haldi)" ${S}/><path d="M20 19l3 3M32 15v4M44 19l-3 3M15 44l4-1M49 44l-4-1" ${S}/>`,
  park: `<path d="M28 42h8v16h-8z" fill="var(--clay)" ${S}/><path d="M32 5a15 15 0 0 1 14 11 13 13 0 0 1-4 28H22a13 13 0 0 1-4-28A15 15 0 0 1 32 5z" fill="var(--sage)" ${S}/>`,
};
const svg = (type, size = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">${ART[type] ?? ART.park}</svg>`;
const art = svg;
const TYPES = { cafe: 'Cafe', restaurant: 'Restaurant', bar: 'Bar', sweets: 'Sweets and bakery', heritage: 'Heritage', temple: 'Temple', museum: 'Museum', gallery: 'Gallery', 'cultural-centre': 'Cultural centre', archive: 'Archive', bookstore: 'Bookstore', cinema: 'Cinema', theatre: 'Theatre', planetarium: 'Planetarium', park: 'Park', zoo: 'Zoo', market: 'Market or mall' };
const HEX = { ink: '#1C1410', brick: '#B8381F', haldi: '#E8A317', sage: '#C9D6B5', clay: '#D9B99B', white: '#fff' };
const json = (f) => JSON.parse(readFileSync(`${process.cwd()}/data/${f}`, 'utf8'));
const plain = (name) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

/** Every place in the machine: Peak Pune's checked places first, then OpenStreetMap places from our area guides and data/play. */
export function goPlaces(checked, slugOf) {
  const d = json('play/places.json');
  const guide = (file, area) => json(file).places.filter((p) => !d.leave_out.some((id) => p.id.startsWith(id))).map((p) => ({ ...p, area: p.neighbourhood ?? area }));
  const all = checked.map((r) => ({ id: slugOf(r), name: r.name, type: r.type, area: r.neighbourhood === 'UNKNOWN' ? '' : r.neighbourhood, lat: r.lat, lon: r.lon, url: `/places/${slugOf(r)}/`, checked: 1 }));
  for (const p of [...guide('koregaonpark/places.json', 'Koregaon Park'), ...guide('eastpune/places.json', ''), ...d.places]) {
    const type = /\bmall\b/i.test(p.name) ? 'market' : { mall: 'market', landmark: 'heritage' }[p.type] ?? (/kaka halwai|sweet/i.test(p.name) ? 'sweets' : p.type);
    const a = plain(p.name);
    // Same name within about 400 m is the same place.
    const twin = all.some((q) => { const b = plain(q.name); return (a.startsWith(b.slice(0, 9)) || b.startsWith(a.slice(0, 9))) && Math.hypot(p.lat - q.lat, p.lon - q.lon) < 0.004; });
    if (TYPES[type] && !twin) all.push({ id: p.id.replace(/^(?=\d)/, 'n'), name: p.name, type, area: p.area ?? '', lat: p.lat, lon: p.lon, url: `https://www.openstreetmap.org/${p.osm}` });
  }
  const inKp = (p) => p.lat > 18.528 && p.lat < 18.545 && p.lon > 73.88 && p.lon < 73.905;
  for (const [name, why, source] of d.praise) {
    const kpOnly = source.includes('lbb.in') || name === 'Malaka Spice';
    for (const p of all) if (plain(p.name).startsWith(plain(name)) && (!kpOnly || inKp(p))) Object.assign(p, { why, source });
  }
  return all;
}
// Where to spend the day: a name and the middle of the area.
const AREAS = [['Old city and Deccan', 18.516, 73.85], ['Camp', 18.514, 73.879], ['Koregaon Park and Kalyani Nagar', 18.542, 73.897], ['Viman Nagar and Kharadi', 18.558, 73.93], ['Kothrud', 18.505, 73.815], ['Baner and Aundh', 18.56, 73.793]];

export function goMain(all) {
  const stars = all.filter((p) => p.why), kinds = Object.keys(TYPES).map((t) => [t, all.filter((p) => p.type === t)]).filter(([, ps]) => ps.length);
  const data = { places: all, types: TYPES, art: Object.fromEntries(kinds.map(([t]) => [t, art(t).replace(/var\(--(\w+)\)/g, (_, c) => HEX[c])])) };
  return `<style>
.day{display:grid;gap:var(--s6);align-items:start}
@media (min-width:900px){.day:has(#day-stage:not([hidden])){grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}}
#day-stage{position:relative;aspect-ratio:1/1.06;max-height:680px;width:100%}
#day-stage canvas{display:block;cursor:pointer}
#day-ticket{background:var(--white);border:3px solid var(--ink);border-radius:var(--r-card);padding:var(--s5);box-shadow:var(--lift)}
#day-ticket ol{list-style:none;margin:var(--s4) 0;padding:0}
#day-ticket li{display:grid;grid-template-columns:40px 1fr auto;gap:var(--s3);align-items:center;padding:var(--s3) 0;border-top:2px dashed var(--ink)}
#day-ticket li svg{width:40px;height:40px}#day-ticket li strong{display:block}
.go-list{columns:3 220px;padding:0;list-style:none}.go-list li{break-inside:avoid;padding:var(--s1) 0}
@media (prefers-reduced-motion:no-preference){#day-ticket.print{animation:day-print .7s steps(9) both}@keyframes day-print{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 -12px -12px 0)}}}
</style>
<section class="hero"><h1>One day in Pune</h1><p class="lede">Do not know what to do? Pull the lever. The machine plans your whole day from ${all.length} real places.</p></section>
<section class="section" id="machine" aria-label="Pune day machine"><form class="plan-form" id="day-form" hidden><label><span>Where</span><select id="day-area"><option value="">Anywhere in Pune</option>${AREAS.map(([n, la, lo]) => `<option value="${la},${lo}">${n}</option>`).join('')}</select></label><p class="actions full"><button class="primary" type="submit">Pull the lever</button></p></form>
<div class="day"><div id="day-stage" hidden></div><div id="day-ticket" aria-live="polite" hidden></div></div>
<noscript><p class="lede">The machine needs JavaScript. Every place it knows is listed below.</p></noscript>
<p class="note">Places are picked by chance, near each other. Highly rated ones come up more often. Peak Pune has not visited them all, so check timings before you go. Places: © OpenStreetMap contributors.</p>
<script type="application/json" id="day-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script></section>
<section class="section" id="stars"><div class="section-head"><h2>Highly rated places in Pune</h2><p>Each one was picked by a guide you can open and read. These are their opinions, not ours.</p></div><div class="grid">${stars.map((p) => `<article class="card"><div class="inner"><span class="eyebrow">${TYPES[p.type]}${p.area ? ` · ${esc(p.area)}` : ''}</span><h3>${esc(p.name)}</h3><p>${esc(p.why)}.</p><p class="actions"><a class="chip" href="${esc(p.source)}">Read the guide</a> <a class="chip" href="${esc(p.url)}">See the place</a></p></div></article>`).join('')}</div></section>
<section class="section" id="all"><div class="section-head"><h2>Every place in the machine</h2><p>Places with a Peak Pune page have checked details. The rest open on OpenStreetMap.</p></div>
${kinds.map(([t, ps]) => `<details class="faq-item"><summary>${TYPES[t]} (${ps.length})</summary><ul class="go-list">${ps.map((p) => `<li><a href="${esc(p.url)}">${esc(p.name)}</a>${p.area ? ` <span class="note">${esc(p.area)}</span>` : ''}</li>`).join('')}</ul></details>`).join('\n')}
<p class="actions"><a class="primary" href="/places/">See our checked places</a> <a class="chip" href="/map/">Open the city map</a></p></section>
<section class="section"><div class="section-head"><h2>And where not to go</h2></div><p>${MADHUR} is an illustrated map of food businesses that the Maharashtra FDA reportedly acted against. It is Madhur's own work and a fun one, so go and see it.</p><p class="actions"><a class="chip" href="${AVOID}">Open Madhur's map</a> <a class="chip" href="${FOOD_PATH}">Check a restaurant yourself</a></p></section>`;
}
export const goLd = (site, all) => [{ '@type': 'ItemList', name: 'Highly rated places in Pune', itemListElement: all.filter((p) => p.why).map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: p.url.startsWith('/') ? site + p.url : p.url })) }];

export const TOOLS = [
  ['Go out', [['Pune day machine', 'Pull the lever on a 3D slot machine and get a full day out.', GO_PATH], ['Events calendar', 'Checked plans by week and month, with calendar files.', '/calendar/'], ['Plan a meetup', 'Share one link and see who is coming.', '/cal/'], ['Watch together', 'Find people for the same film.', '/watch-together/'], ['City map', 'Every listed place on a detailed map.', '/map/'], ['Food check', 'Check a restaurant\'s licence, or report a dirty kitchen.', FOOD_PATH]]],
  ['Get around and outside', [['Metro planner', 'Routes, fares and stations. Works offline.', '/PuneMetroguide/'], ['Best time to run', 'Heat, rain and air quality by the hour, plus a pace planner.', '/run/'], ['3D fort map', 'Fly over the forts and hills around Pune.', '/outdoors/3d-map/'], ['3D Moon', 'Tonight\'s Moon, eclipses and planets over Pune.', '/sky/']]],
  ['Know your city', [['Ward finder', 'Type your area to find your corporators and ward office.', '/pmc/'], ['Kharadi finder', 'Food and essentials near the Kharadi offices.', '/kharadi/'], ['Pune groups', 'WhatsApp channels and chats, circling in 3D.', '/groups/']]],
];
export function toolsMain() {
  const card = ([h, p, href]) => `<a class="card" href="${href}"><div class="inner"><h3>${esc(h)}</h3><p>${esc(p)}</p></div></a>`;
  return `<section class="hero"><h1>Pune tools</h1><p class="lede">Small, free things that make the city easier. No sign-up.</p></section>
${TOOLS.map(([h, items]) => `<section class="section"><div class="section-head"><h2>${h}</h2></div><div class="grid">${items.map(card).join('')}</div></section>`).join('\n')}
<section class="section" id="others"><div class="section-head"><h2>Made by others in Pune</h2><p>We did not make these. We just like them.</p></div><div class="grid"><a class="card" href="${AVOID}"><div class="inner"><span class="eyebrow">By Madhur</span><h3>Pune places to avoid</h3><p>An illustrated map of food businesses that the Maharashtra FDA reportedly acted against. Some may have reopened since, so read the linked reports.</p></div></a></div><p class="actions"><a class="chip" href="/partner/">Made something for Pune? Tell us</a></p></section>`;
}
export const toolsLd = (site) => [{ '@type': 'ItemList', name: 'Free tools for Pune', itemListElement: TOOLS.flatMap(([, t]) => t).map(([name, , href], i) => ({ '@type': 'ListItem', position: i + 1, name, url: site + href })) }];

export const FOOD_FAQ = [
  ['Is there a list of Pune restaurants with suspended licences?', 'Two independent sites collect news reports: Pune places to avoid, a map by Madhur, and Food Safety Watch by India Food Network. Both warn that a place may have reopened since. Peak Pune does not keep its own list.'],
  ['If a place is not on a list, is it safe?', 'Not always. Many places have never been inspected or reported. Look at the licence, the kitchen and the food yourself.'],
  ['How do I complain about a restaurant in Pune?', 'Use the Maharashtra FDA complaint portal at complaints.mahafda.in. You confirm your mobile number, describe the problem and add photos. You can also call the FSSAI helpline, 1800 11 2100, from 9 am to 6 pm.'],
  ['What should I do if food made me ill?', 'See a doctor first. Keep the bill, take photos of the food and the packet, and note the date and time. Then file the complaint.'],
];
export function foodMain() {
  const step = (tag, h, p, href, label) => `<article class="card"><div class="inner"><span class="eyebrow">${tag}</span><h3>${h}</h3><p>${p}</p>${href ? `<p class="actions"><a class="chip" href="${href}">${label}</a></p>` : ''}</div></article>`;
  return `<section class="hero"><h1>Is this Pune restaurant safe?</h1><p class="lede">Nobody can promise that. But in two minutes you can check its food licence, look for reported action, and report a dirty kitchen.</p></section>
<section class="section" id="check"><div class="section-head"><h2>Check a licence number</h2><p>Look for the 14-digit FSSAI number on the wall, the bill or the delivery app.</p></div>
<form class="plan-form" id="food-form"><label class="full"><span>FSSAI number</span><input id="food-number" inputmode="numeric" autocomplete="off" maxlength="24" placeholder="14 digits"></label></form>
<p class="lede" id="food-answer" role="status"></p>
<p class="actions"><a class="primary" href="${FOSCOS}">Look it up on FSSAI's site</a></p><p class="note">On that site, choose FBO Search and enter the number. Compare the name and address with the place you are in. This page only checks the shape of the number: it cannot tell if a licence is real or active, and nothing you type leaves your device.</p></section>
<section class="section"><div class="section-head"><h2>Before you eat, and after</h2></div><div class="grid">
${step('See', 'Look for reported action', `${MADHUR} puts reported FDA action on a map. Some places may have reopened, so open the linked report.`, AVOID, "Open Madhur's map")}
${step('Search', 'Search by name', 'Food Safety Watch by India Food Network lists reported action across Maharashtra, with sources.', WATCH, 'Search the list')}
${step('Report', 'Report a dirty kitchen', 'The Maharashtra FDA portal takes complaints with photos. You sign in with a code sent to your phone.', COMPLAIN, 'Complain to the FDA')}
${step('Call', 'FSSAI helpline', 'Free to call, 9 am to 6 pm.', 'tel:1800112100', 'Call 1800 11 2100')}
</div></section>
<section class="section"><div class="section-head"><h2>Questions people ask</h2></div><div class="steps">${FOOD_FAQ.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('')}</div>
<p class="note">Peak Pune is independent and is not part of the FDA or FSSAI. Links and phone number checked on 29 December 2026.</p></section>
<section class="section"><p class="actions"><a class="primary" href="${GO_PATH}">Plan a day in Pune</a> <a class="chip" href="${TOOLS_PATH}">More Pune tools</a></p></section>`;
}
