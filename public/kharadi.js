// /kharadi/ "What is near my office?". The build uses the same functions to write the first list,
// so the page is complete without JavaScript; this file only re-sorts it when the choices change.
export function nearest(places, office, type, count = 12) {
  // Flat-earth distance in metres: exact enough across the 3 km this page covers.
  const m = (p) => Math.hypot((p.lat - office.lat) * 110600, (p.lon - office.lon) * 111320 * Math.cos((office.lat * Math.PI) / 180));
  return places.filter((p) => p.type === type).map((p) => ({ name: p.name, href: p.href ?? `https://www.openstreetmap.org/${p.osm}`, m: m(p) })).sort((a, b) => a.m - b.m).slice(0, count);
}
export const distanceLabel = (m) => (m < 950 ? `about ${Math.max(50, Math.round(m / 50) * 50)} m` : `about ${(m / 1000).toFixed(1)} km`);

const form = globalThis.document?.getElementById('near-form');
if (form) {
  const read = (id) => JSON.parse(document.getElementById(id).textContent);
  const places = read('map-data'), offices = read('near-data');
  const render = () => document.getElementById('near-list').replaceChildren(...nearest(places, offices.find((o) => o.id === form.elements.office.value), form.elements.type.value).map((p) => {
    const li = document.createElement('li'), a = document.createElement('a'), d = document.createElement('span');
    a.href = p.href; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; a.textContent = p.name;
    d.className = 'note'; d.textContent = distanceLabel(p.m);
    li.append(a, ' ', d);
    return li;
  }));
  form.addEventListener('change', render);
  render(); // the browser may restore earlier choices on reload
}
