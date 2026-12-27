// /outdoors/3d-map/: forts, peaks and city hills on a 3D map. Trek details are Pune Trekkers' own, credited on the page.
import { readFileSync } from 'node:fs';
import { BANDS, EXAGGERATION, WATER } from '../public/hills/hills.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const HILLS_PATH = '/outdoors/3d-map/';
export const HILLS_TITLE = '3D map of forts and hills near Pune | Peak Pune';
export const HILLS_DESCRIPTION = 'Fly over the Sahyadri in 3D: Sinhagad, Rajgad, Torna, Lohagad, Kalsubai and more forts near Pune on real terrain, with level, climb time and distance.';

/** Every place on the map. Forts already in the outdoors data keep the details shown on their own pages. */
export function hillsData(outdoors) {
  const d = JSON.parse(readFileSync(process.cwd() + '/data/hills/hills.json', 'utf8'));
  const rows = new Map(outdoors.map((r) => [r.id.replace(/^run-(trek-)?/, ''), r]));
  const treks = d.treks.flatMap((h) => {
    const r = h.name ? h : rows.get(h.slug); // a row that is not published has no page and stays off the map
    if (!r) return [];
    return [{ slug: h.slug, lat: h.lat, lon: h.lon, name: r.name, level: r.difficulty, time: r.trek_time_text, km: r.distance_from_pune_km, from: h.distance_text ?? `About ${r.distance_from_pune_km} km${r.travel_time_text ? `, ${r.travel_time_text}` : ''}`, start: r.start_point, months: r.best_months, href: h.url ?? `/outdoors/${h.slug}/`, link: h.url ? 'Guide on Pune Trekkers' : 'Trek details' }];
  });
  return [...treks.sort((a, b) => a.km - b.km), ...d.city.map((c) => ({ ...c, city: true }))];
}

export function hillsMain(places) {
  const treks = places.filter((p) => !p.city), city = places.filter((p) => p.city);
  const forMap = [{ name: 'PUNE', lat: 18.5194, lon: 73.8553 }, ...places.map((p) => ({ slug: p.slug, name: p.name, lat: p.lat, lon: p.lon, city: p.city, href: p.href, link: p.link, info: p.city ? p.about : `${p.level}. ${p.time}. ${p.from}.` }))];
  const options = (list) => list.map((p) => `<option value="${p.slug}">${esc(p.name)}</option>`).join('');
  const card = (p) => `<article class="card"><div class="inner"><span class="eyebrow">${p.city ? 'In the city' : esc(p.level)}</span><h3>${esc(p.name)}</h3>${p.city ? `<p>${esc(p.about)}</p>` : `<p>${esc(p.time)}</p><p>${esc(p.from)}</p><p>Starts at ${esc(p.start)}${p.months ? `<br>Best: ${esc(p.months)}` : ''}</p>`}<p class="actions"><a class="chip" href="#${p.slug}" data-fly="${p.slug}">Show on the map</a>${p.href ? `<a class="chip" href="${esc(p.href)}" rel="noopener">${esc(p.link)}</a>` : ''}</p></div></article>`;
  const key = [...BANDS.map(([top, hex], i) => [hex, i === 0 ? `Under ${top} m` : top === Infinity ? `Over ${BANDS[i - 1][0]} m` : `${BANDS[i - 1][0]} to ${top} m`]), [WATER, 'Lake or river']];
  return `<style>
#hills-stage{position:relative;height:min(72vh,640px);border:4px solid var(--ink);border-radius:var(--r-card);background:var(--white);overflow:hidden;margin-top:var(--s4)}
#hills-stage canvas{display:block;cursor:grab}
.hills-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.hills-labels>*{position:absolute;left:0;top:0;padding:4px 8px;border:2px solid var(--ink);border-radius:var(--r-pill);background:var(--white);color:var(--ink);font:700 13px/18px var(--body);white-space:nowrap;visibility:hidden}
.hills-labels>button{pointer-events:auto;cursor:pointer}.hills-labels>.on{background:var(--haldi)}.hills-labels>span{background:var(--ink);color:var(--white)}
#hills-tools:not([hidden]){display:flex;flex-wrap:wrap;gap:var(--s3);align-items:end}#hills-tools label{flex:1 1 220px}
#hills-info{min-height:52px;margin-top:var(--s3)}
.hills-key{display:flex;flex-wrap:wrap;gap:var(--s2) var(--s4);list-style:none;margin:var(--s3) 0 0;padding:0;font-size:14px}.hills-key i{display:inline-block;width:16px;height:16px;border:2px solid var(--ink);margin-right:6px;vertical-align:-3px}
</style>
<section class="hero"><h1>Forts and hills in 3D</h1><p class="lede">${treks.length} forts and peaks around Pune, and ${city.length} hills inside the city, on the real shape of the Sahyadri. Pick one and fly there.</p></section>
<section class="section" id="map"><div class="section-head"><h2>The map</h2><p id="hills-status" role="status">The 3D map needs JavaScript. Every place is also listed below.</p></div>
<div class="plan-form" id="hills-tools" hidden><label><span>Go to</span><select id="hills-go"><option value="">All around Pune</option><optgroup label="Forts and peaks, nearest first">${options(treks)}</optgroup><optgroup label="In the city">${options(city)}</optgroup></select></label>
<button class="chip" type="button" data-move="in">Zoom in</button><button class="chip" type="button" data-move="out">Zoom out</button><button class="chip" type="button" data-move="left">Turn left</button><button class="chip" type="button" data-move="right">Turn right</button></div>
<div id="hills-stage"></div><p id="hills-info" aria-live="polite"></p>
<ul class="hills-key" aria-label="Height above sea level">${key.map(([hex, text]) => `<li><i style="background:${hex}"></i>${text}</li>`).join('')}</ul>
<p class="note">Heights are drawn ${EXAGGERATION} times taller than life so the hills stand out. Each square of ground is about 300 m wide, so cliffs and narrow summits look softer than they are. Do not use this map to find your way on a trek.</p></section>
<section class="section" id="forts"><div class="section-head"><h2>Forts and peaks, nearest first</h2><p>Levels, times and distances are from Pune Trekkers' volunteer-written guides. Peak Pune does not organise treks.</p></div><div class="grid">${treks.map(card).join('')}</div></section>
<section class="section" id="city"><div class="section-head"><h2>Hills in the city</h2></div><div class="grid">${city.map(card).join('')}</div></section>
<section class="section" id="data"><div class="section-head"><h2>Where this comes from</h2></div>
<p>Fort positions and trek details: <a href="https://punetrekkers.org/treks-near-pune">Pune Trekkers</a>, read on 27 December 2026. City hill positions: <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>.</p>
<p>Terrain: <a href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM">Copernicus DEM</a>, simplified by Peak Pune. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</p></section>
<script type="application/json" id="hills-data">${JSON.stringify(forMap).replace(/</g, '\\u003c')}</script>`;
}
