// /kharadi/: food, cafes, shops and gyms in Kharadi, with a "near my office" list.
// Venue data is read from OpenStreetMap (data/kharadi/places.json). Nothing here claims Peak Pune visited, ranked or checked a venue.
import { readFileSync } from 'node:fs';
import { nearest, distanceLabel } from '../public/kharadi.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const KH_PATH = '/kharadi/';
export const KH_TITLE = 'Kharadi, Pune: food, cafes, gyms near EON and WTC | Peak Pune';
export const KH_DESCRIPTION = 'Restaurants, cafes, supermarkets and gyms in Kharadi, Pune on a map. Pick your office, such as EON or World Trade Center, to see what is closest.';
const TYPES = [['restaurant', 'Restaurants', 'Restaurant'], ['cafe', 'Cafes, bakeries and desserts', 'Cafe'], ['bar', 'Bars', 'Bar'], ['shop', 'Supermarkets and shopping', 'Shop'], ['gym', 'Gyms', 'Gym'], ['hotel', 'Hotels', 'Hotel']];
export const khData = () => JSON.parse(readFileSync(process.cwd() + '/data/kharadi/places.json', 'utf8'));
const osmUrl = (p) => `https://www.openstreetmap.org/${p.osm}`;
const detail = (p) => [p.cuisine.join(', '), p.street, p.hours ? `Hours listed: ${p.hours}` : ''].filter(Boolean).join(' · ');

export function khMain(data = khData()) {
  const { places, offices } = data;
  const label = Object.fromEntries(TYPES.map(([t, , one]) => [t, one]));
  const pins = [
    ...places.map((p) => ({ id: p.osm.replace('/', '-'), name: p.name, type: p.type, label: label[p.type], neighbourhood: 'Kharadi', lat: p.lat, lon: p.lon, summary: detail(p) || 'Listed in OpenStreetMap, with no further details.', href: osmUrl(p) })),
    ...offices.map((o) => ({ id: `office-${o.id}`, name: o.name, type: 'landmark', label: 'Office', neighbourhood: 'Kharadi', lat: o.lat, lon: o.lon, summary: 'Office landmark.', href: osmUrl(o) })),
  ];
  const filters = [...TYPES, ['landmark', 'Offices']].map(([t, l]) => `<button class="chip" type="button" data-type="${t}" aria-pressed="true">${esc(l)}</button>`).join('');
  const options = (rows) => rows.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  const near = nearest(places, offices[0], 'restaurant').map((p) => `<li><a href="${esc(p.href)}" rel="noopener nofollow">${esc(p.name)}</a> <span class="note">${esc(distanceLabel(p.m))}</span></li>`).join('');
  const lists = TYPES.map(([t, l]) => { const rs = places.filter((p) => p.type === t); return `<section class="section" id="${t}"><div class="section-head"><h2>${esc(l)}</h2><p>${rs.length} listed</p></div><ul class="map-list">${rs.map((p) => `<li><a href="${esc(osmUrl(p))}" rel="noopener nofollow">${esc(p.name)}</a>${detail(p) ? ` <span class="note">${esc(detail(p))}</span>` : ''}</li>`).join('')}</ul></section>`; }).join('\n');
  const card = (eyebrow, h, text, href, cta) => `<article class="card"><div class="inner"><span class="eyebrow">${eyebrow}</span><h3>${h}</h3><p>${text}</p><p class="actions"><a class="chip" href="${href}">${cta}</a></p></div></article>`;
  const main = `<div class="map-head"><h1>Kharadi</h1><p class="lede">Where to eat, get coffee, shop and work out around Kharadi's offices: ${places.length} places from OpenStreetMap, nearest to your office first.</p></div>
<section class="section" id="near"><div class="section-head"><h2>What is near my office?</h2></div>
<form class="plan-form" id="near-form"><label><span>Your office</span><select name="office">${options(offices.map((o) => [o.id, o.name]))}</select></label><label><span>Looking for</span><select name="type">${options(TYPES.map(([t, l]) => [t, l]))}</select></label></form>
<ul class="map-list" id="near-list" aria-live="polite">${near}</ul>
<p class="note">Straight-line distance, so the walk is longer.</p></section>
<section class="section map-section" aria-label="Map of Kharadi">
<div class="map-frame"><div id="ep-map" class="map-canvas" data-center="73.9465,18.5535" data-zoom="13.4" role="application" aria-label="Interactive map of Kharadi. Every pinned place is also listed after this map."></div>
<p class="map-fallback" id="map-fallback">The interactive map needs JavaScript and WebGL. Every place is listed below.</p></div>
<p class="note map-status" id="map-status" role="status"></p>
<nav class="chips map-filters" id="map-filters" aria-label="Filter pins by category">${filters}</nav></section>
<section class="section" id="more"><div class="section-head"><h2>More to do in Kharadi</h2></div><div class="grid">
${card('Run', 'Kharadi loop', 'A 5.73 km loop mapped by PuneRunners Club. Mapped, not run-tested.', '/outdoors/kharadi-loop/', 'See the route')}
${card('Late night', 'Open late in Kharadi', 'Food and bars listed as open after midnight, with a source for each.', '/nightout/kharadi/', 'See what is open')}
${card('Metro', 'Nearest station: Ramwadi', 'Kharadi has no Metro station today. Ramwadi, on the Aqua line, is about 3.6 km away in a straight line.', '/PuneMetroguide/', 'Plan a Metro trip')}
${card('With people', 'Plan a team lunch or meetup', 'Make a page, share one link, and see who is coming. No sign-in.', '/cal/', 'Plan a meetup')}
</div></section>
${lists}
<section class="section" id="data"><div class="section-head"><h2>Where this list comes from</h2></div>
<p>Names, cuisines, streets and hours come from OpenStreetMap contributors (ODbL), read on 26 December 2026. ${esc(data.area_note)} OpenStreetMap is edited by volunteers. Peak Pune did not visit or rank these places, so one may have closed, moved or changed its hours: check before you go.</p>
<p>For the wider area, see the <a href="/eastpune/">East Pune guide</a>.</p></section>
<script type="application/json" id="map-data">${JSON.stringify(pins).replace(/</g, '\\u003c')}</script>
<script type="application/json" id="near-data">${JSON.stringify(offices.map(({ id, lat, lon }) => ({ id, lat, lon }))).replace(/</g, '\\u003c')}</script>`;
  return { main, pins };
}

export const khLd = (siteUrl, pins) => {
  const listed = pins.filter((p) => p.type !== 'landmark');
  return [
    { '@type': 'Place', '@id': `${siteUrl}${KH_PATH}#place`, name: 'Kharadi, Pune', url: siteUrl + KH_PATH, description: KH_DESCRIPTION, address: { '@type': 'PostalAddress', addressLocality: 'Pune', addressRegion: 'Maharashtra', addressCountry: 'IN' }, geo: { '@type': 'GeoCoordinates', latitude: 18.5513, longitude: 73.9417 } },
    { '@type': 'ItemList', name: 'Places in Kharadi', numberOfItems: listed.length, itemListElement: listed.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name })) },
  ];
};
