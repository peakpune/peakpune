// More ways into the same hand-picked plans: today, this weekend, free, by area, and a static map.
// Every view reads the radar picks only. Nothing here lists a plan that is not already checked by hand.
export const VIEWS = { today: '/events/today/', weekend: '/events/weekend/', free: '/events/free/', area: '/events/area/', map: '/events/map/' };
export const areaSlug = (a) => a.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const areaPath = (a) => `${VIEWS.area}${areaSlug(a)}/`;
export const osmLink = (p) => `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}`;
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const addD = (d, n) => iso(Date.parse(d + 'T00:00:00Z') + n * DAY);
const dow = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; // Monday = 0
export const lastDay = (p) => (p.end ? p.end.slice(0, 10) : p.start_date);
export const istToday = (now) => iso(now + 19800000);
export const overlaps = (p, from, to) => p.start_date <= to && lastDay(p) >= from;
export const weekendOf = (today) => { const sat = addD(today, dow(today) === 6 ? -1 : 5 - dow(today)); return [sat, addD(sat, 1)]; };

export function viewNav(current, esc) {
  const items = [['/calendar/', 'Calendar'], [VIEWS.today, 'Today'], [VIEWS.weekend, 'This weekend'], [VIEWS.free, 'Free'], [VIEWS.area, 'By area'], [VIEWS.map, 'Map'], ['/events/fitness/', 'Run, ride, trek']];
  return `<nav class="chips jump" aria-label="Ways to browse plans">${items.map(([h, l]) => `<a class="chip" href="${h}"${h === current ? ' aria-current="page"' : ''}>${esc(l)}</a>`).join('')}</nav>`;
}

export function listPage({ eyebrow, h1, lede, plans, cardOf, empty, nav, extra = '', dayView = '', scriptTag = '', more = '', moreOf }) {
  const cards = plans.map(cardOf).join('');
  const rest = more && moreOf ? `<section class="section"><div class="section-head"><h2>${more}</h2></div><div class="radar-cards">${moreOf}</div></section>` : '';
  return `<div class="hero hero-single"><div><div class="eyebrow">${eyebrow}</div><h1>${h1}</h1><p class="lede">${lede}</p></div></div>${nav}<section class="section" id="plans"${dayView ? ` data-day-view="${dayView}"` : ''}><h2 class="sr-only">Plans</h2><div class="radar-cards">${cards}</div><p class="note radar-empty" id="day-empty"${plans.length ? ' hidden' : ''}>${empty}</p></section>${extra}${rest}${scriptTag}`;
}

export function areaIndexMain({ groups, unplaced, nav, esc }) {
  const cards = groups.map(([a, ps]) => `<a class="card link-card" href="${areaPath(a)}"><div class="inner"><span class="eyebrow">${ps.length} plan${ps.length === 1 ? '' : 's'}</span><h3>${esc(a)}</h3><p>${esc(ps.map((p) => p.name).join(', '))}</p><span class="go">See plans</span></div></a>`).join('');
  return `<div class="hero hero-single"><div><div class="eyebrow">By area</div><h1>Plans by area in Pune</h1><p class="lede">Where the checked plans are, by the area of the venue. An area shows up here only while it has a plan.</p></div></div>${nav}<section class="section"><h2 class="sr-only">Areas</h2><div class="grid">${cards || '<p class="note">No plans with a confirmed area right now.</p>'}</div>${unplaced.length ? `<p class="note">Area not confirmed on the source page: ${unplaced.map((p) => `<a href="/events/${p.id}/">${esc(p.name)}</a>`).join(', ')}.</p>` : ''}</section>`;
}

// A flat, to-scale plot of plan venues. No tiles, no script, no third party: only the coordinates we hold.
export function mapMain({ plans, nav, esc, cardLink }) {
  const pinned = plans.filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number');
  const unpinned = plans.filter((p) => !pinned.includes(p));
  let svg = '<p class="note">No plan has a confirmed location right now.</p>';
  if (pinned.length) {
    const W = 360, H = 300, pad = 36;
    const kmLat = 110.6, kmLon = 111.32 * Math.cos((pinned.reduce((s, p) => s + p.lat, 0) / pinned.length) * Math.PI / 180);
    const xs = pinned.map((p) => p.lon * kmLon), ys = pinned.map((p) => -p.lat * kmLat);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, 8); // never zoom closer than 8 km
    const k = (Math.min(W, H) - 2 * pad) / span;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const px = (x) => (W / 2 + (x - cx) * k).toFixed(1), py = (y) => (H / 2 + (y - cy) * k).toFixed(1);
    const scale = 5 * k;
    let grid = '';
    for (let n = -12; n <= 12; n++) { const gx = W / 2 + n * scale, gy = H / 2 + n * scale; if (gx > 4 && gx < W - 4) grid += `<line x1="${gx.toFixed(1)}" y1="2" x2="${gx.toFixed(1)}" y2="${H - 2}" class="mg"/>`; if (gy > 4 && gy < H - 4) grid += `<line x1="2" y1="${gy.toFixed(1)}" x2="${W - 2}" y2="${gy.toFixed(1)}" class="mg"/>`; }
    const pins = pinned.map((p, i) => { const x = px(p.lon * kmLon), y = py(-p.lat * kmLat); return `<a href="/events/${esc(p.id)}/"><title>${esc(p.name)}${p.geo === 'approx' ? ' (approximate spot)' : ''}</title><circle cx="${x}" cy="${y}" r="13" class="mp${p.geo === 'approx' ? ' approx' : ''}"/><text x="${x}" y="${(+y + 4.5).toFixed(1)}" text-anchor="middle" class="mt">${i + 1}</text></a>`; }).join('');
    svg = `<svg class="evmap" viewBox="0 0 ${W} ${H}" role="group" aria-label="Flat plot of ${pinned.length} plan venue${pinned.length === 1 ? '' : 's'} around Pune, north is up"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" class="mf"/>${grid}<text x="${W - 14}" y="22" text-anchor="end" class="ml">N ↑</text>${pins}<line x1="16" y1="${H - 20}" x2="${(16 + scale).toFixed(1)}" y2="${H - 20}" class="ms"/><text x="16" y="${H - 26}" class="ml">5 km</text></svg>`;
  }
  const rows = pinned.map((p, i) => `<li><span class="mn">${i + 1}</span><div><a href="/events/${esc(p.id)}/">${esc(p.name)}</a><br><small>${esc(p.venue)}${p.geo === 'approx' ? ' · approximate spot' : ''} · <a href="${osmLink(p)}" rel="noopener">OpenStreetMap ↗</a></small></div></li>`).join('');
  return `<div class="hero hero-single"><div><div class="eyebrow">Map</div><h1>Plans on a map</h1><p class="lede">Venues of the checked plans, plotted to scale with north up. No map tiles and no tracking, so it loads fast. Tap a number for the plan.</p></div></div>${nav}<section class="section">${svg}${pinned.length ? '<p class="note">Grid squares are 5 km.</p>' : ''}${rows ? `<ol class="evmap-list">${rows}</ol>` : ''}${unpinned.length ? `<p class="note">No confirmed location yet, so not plotted: ${unpinned.map((p) => `<a href="/events/${esc(p.id)}/">${esc(p.name)}</a>`).join(', ')}.</p>` : ''}<p class="note">Spots come from the venue address on the source page. Marked approximate means the venue is a large site or has no single address.</p></section>`;
}
