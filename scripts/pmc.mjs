// /pmc/: who runs Pune. Every name comes from data/pmc/pmc.json, read from PMC's own site and gazettes or named news reports.
// Official roles only: the gazette also prints home addresses, which never belong here.
import { readFileSync } from 'node:fs';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const PMC_PATH = '/pmc/';
export const PMC_TITLE = 'PMC corporators by area: find your ward in Pune | Peak Pune';
export const PMC_DESCRIPTION = 'Type your area to find your PMC ward, its corporators and ward office. Plus the Pune mayor, municipal commissioner and committees, with sources.';
export const pmcData = () => JSON.parse(readFileSync(process.cwd() + '/data/pmc/pmc.json', 'utf8'));
const link = (href, text) => `<a href="${esc(href)}" rel="noopener">${esc(text)}</a>`;

export function pmcMain(d = pmcData()) {
  const seats = d.wards.flatMap((w) => w.corporators);
  const parties = Object.entries(seats.reduce((n, c) => ({ ...n, [c.party]: (n[c.party] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const office = Object.fromEntries(d.offices.map((o) => [o.id, o]));
  const s = d.sources;
  const leaders = d.leaders.map((l) => `<article class="card"><div class="inner"><span class="eyebrow">${esc(l.post)}</span><h3>${esc(l.name)}</h3><p>${esc(l.detail)}</p><p>${esc(l.does)}</p><p class="note">Source: ${link(l.source[1], l.source[0])}</p></div></article>`).join('');
  const who = Object.fromEntries(d.leaders.map((l) => [l.post, l.name]));
  const node = (post, name, kids = '') => `<li><strong>${esc(post)}</strong>${name ? `<br>${name}` : ''}${kids && `<ul>${kids}</ul>`}</li>`;
  const elected = node('Voters of Pune', `${d.wards.length} wards`, node('General body', `<a href="#find">${seats.length} elected corporators</a> and ${d.nominated.flatMap(([, n]) => n).length} nominated`,
    node('Mayor', esc(who.Mayor), node('Deputy Mayor', esc(who['Deputy Mayor'])))
    + node('Leader of the House', esc(who['Leader of the House'])) + node('Leader of the Opposition', esc(who['Leader of the Opposition']))
    + d.committees.map((c) => node(c.name, `Chair: ${esc(c.chair)}`)).join('')
    + node(`${d.offices.length} ward committees`, '<a href="#offices">Chairs are listed by ward office</a>')));
  const zones = [...new Set(d.offices.map((o) => o.zone))].sort();
  const administration = node('Government of Maharashtra', 'Appoints the commissioner', node('Municipal Commissioner', esc(who['Municipal Commissioner']),
    d.additional_commissioners.map(([n, r]) => node(`Additional Commissioner (${r})`, esc(n))).join('')
    + zones.map((z) => node(`Zone ${z}`, 'Deputy commissioner', d.offices.filter((o) => o.zone === z).map((o) => `<li><a href="#office-${o.id}">${esc(o.name)}</a><br>${esc(o.officer)}</li>`).join(''))).join('')));
  const wards = d.wards.map((w) => `<article class="card" id="ward-${w.no}"><div class="inner"><span class="eyebrow">Ward ${w.no}</span><h3>${esc(w.name)}</h3><ul>${w.corporators.map((c) => `<li><strong>${esc(c.name)}</strong> · ${esc(c.party)}<br><span class="note">Seat ${c.seat}, ${esc(c.reserved)}</span></li>`).join('')}</ul><p>Ward office: <a href="#office-${w.office}">${esc(office[w.office].name)}</a></p><details><summary>Areas in this ward</summary><p class="ward-areas">${w.areas.map((a) => `<span>${esc(a)}</span>`).join(', ')}</p><p class="note">Population ${w.population.toLocaleString('en-IN')}, from the 2011 census.</p></details></div></article>`).join('\n');
  const offices = d.offices.map((o) => `<article class="card" id="office-${o.id}"><div class="inner"><span class="eyebrow">Zone ${o.zone}</span><h3>${esc(o.name)}</h3><p>${esc(o.address)}</p><p><a href="tel:+91${o.phone.replace(/\D/g, '').slice(1)}">${o.phone}</a><br><a href="mailto:${o.email}">${o.email}</a></p><p>Officer: ${esc(o.officer)}<br>Ward committee chair: ${esc(o.chair)}</p><p>Wards: ${o.wards.map((n) => `<a href="#ward-${n}">${n}</a>`).join(', ')}</p></div></article>`).join('\n');
  const committees = d.committees.map((c) => `<article class="card"><div class="inner"><h3>${esc(c.name)}</h3><p>Chair: <strong>${esc(c.chair)}</strong>${c.deputy ? `<br>Deputy: <strong>${esc(c.deputy)}</strong>` : ''}</p><details><summary>All ${c.members.length} members</summary><p>${c.members.map(esc).join(', ')}</p></details></div></article>`).join('');
  return `<section class="hero"><h1>Who runs Pune</h1><p class="lede">Find your ward, the corporators you can call on, and the office that fixes things. All ${seats.length} elected corporators across ${d.wards.length} wards of the Pune Municipal Corporation (PMC).</p></section>
<nav class="chips" aria-label="On this page">${[['find', 'Find your ward'], ['hierarchy', 'Hierarchy'], ['leaders', 'Who is in charge'], ['offices', 'Ward offices'], ['parties', 'Parties'], ['committees', 'Committees']].map(([id, t]) => `<a class="chip" href="#${id}">${t}</a>`).join('')}</nav>
<section class="section" id="find"><div class="section-head"><h2>Find your ward</h2><p>Large areas are split between wards, and PMC's list names only some localities. To be sure, check ${link(s.maps, "PMC's ward maps")}.</p></div>
<form class="plan-form" id="ward-form" role="search"><label class="full"><span>Your area, corporator or ward number</span><input type="search" name="q" placeholder="For example Kharadi" autocomplete="off"></label></form>
<p class="note" id="ward-status" role="status">Showing all ${d.wards.length} wards.</p>
<div class="grid" id="ward-list">${wards}</div></section>
<section class="section" id="hierarchy"><div class="section-head"><h2>PMC hierarchy</h2><p>PMC has two sides. Elected members set policy and approve the budget. The commissioner's administration carries it out.</p></div>
<div class="grid"><article class="card"><div class="inner"><h3>Elected side</h3><ul class="org">${elected}</ul></div></article><article class="card"><div class="inner"><h3>Administration</h3><ul class="org">${administration}</ul></div></article></div>
<p class="note">Zones and ward offices are from ${link(s.offices, 'PMC')}. Zone deputy commissioners are not named because PMC's directory is incomplete for them.</p></section>
<section class="section" id="leaders"><div class="section-head"><h2>Who is in charge</h2></div><div class="grid">${leaders}</div>
<p>Additional commissioners: ${d.additional_commissioners.map(([n, r]) => `${esc(n)} (${esc(r)})`).join('; ')}. Source: ${link(s.officers, 'PMC officers')}.</p></section>
<section class="section" id="offices"><div class="section-head"><h2>Ward offices</h2><p>For roads, water, drains, waste and street lights, start here. PMC's city-wide helpline is <a href="tel:18001030222">1800 103 0222</a> (toll free). You can also complain online at ${link('https://www.pmccare.in/', 'PMC Care')}.</p></div>
<div class="grid">${offices}</div></section>
<section class="section" id="parties"><div class="section-head"><h2>Seats by party</h2><p>Elected 15 January 2026, counted 16 January 2026.</p></div>
<ul class="map-list">${parties.map(([p, n]) => `<li><strong>${esc(p)}</strong> ${n}</li>`).join('')}</ul>
<p>Party leaders in the house: ${d.group_leaders.map(([p, n]) => `${esc(n)} (${esc(p)})`).join('; ')}. Source: ${link(s.group_leaders, 'Punekar News')}.</p>
<h3>Nominated corporators</h3><p>Parties also nominated ten members in March 2026, who do not represent a ward. ${d.nominated.map(([p, n]) => `${esc(p)}: ${n.map(esc).join(', ')}`).join('. ')}. Source: ${link(s.nominated, 'ETV Bharat')}.</p></section>
<section class="section" id="committees"><div class="section-head"><h2>Committees</h2><p>As formed in February 2026.</p></div><div class="grid">${committees}</div>
<p>Half of the Standing Committee is due to retire by a draw of lots proposed for 4 January 2027, so its members will change. Sources: ${link(s.committees, 'PuneNow (members)')}, ${link(s.committee_chairs, 'Punekar News (chairs)')}, ${link(s.draw, 'ITDC India (draw of lots)')}.</p></section>
<section class="section" id="data"><div class="section-head"><h2>Where this comes from</h2></div>
<p>Corporators and parties: ${link(s.winners, "PMC's list of winning candidates")}. Seat reservations: ${link(s.gazette, 'the election result gazette of 19 January 2026')}. Areas and population: ${link(s.formation, 'the ward formation gazette of 6 October 2025')}. Ward offices and officers: ${link(s.offices, 'PMC')}. Ward committee chairs, elected 21 April 2026: ${link(s.chairs, 'The Karbhari')}.</p>
<p>Read on 26 December 2026. Parties are those people were elected under. Officers are transferred often, so call the ward office to confirm. Peak Pune is not part of PMC and supports no party. Home addresses and personal phone numbers are left out on purpose.</p></section>`;
}

export const pmcLd = (siteUrl) => [{ '@type': 'GovernmentOrganization', '@id': `${siteUrl}${PMC_PATH}#pmc`, name: 'Pune Municipal Corporation', alternateName: 'PMC', url: 'https://www.pmc.gov.in/', telephone: '+91-1800-103-0222', address: { '@type': 'PostalAddress', streetAddress: 'Near Mangala Theatre, Shivajinagar', addressLocality: 'Pune', postalCode: '411005', addressRegion: 'Maharashtra', addressCountry: 'IN' } }];
