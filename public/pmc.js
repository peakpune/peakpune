// /pmc/ ward finder. Without JavaScript every ward is simply listed.
const words = (s) => s.toLowerCase().replace(/w/g, 'v').split(/[^a-z0-9]+/).filter(Boolean);
/** True when the query starts at a word in the text. Spaces, and w or v, do not matter: "vimannagar" finds "Viman Nagar". */
export function matches(text, query, loose = false) {
  const fold = (w) => (loose ? w[0] + w.slice(1).replace(/[aeiouy]/g, '').replace(/(.)\1/g, '$1') : w);
  const q = words(query).map(fold).join('');
  const t = words(text).map(fold);
  return q !== '' && t.some((_, i) => t.slice(i).join('').startsWith(q));
}
/** Wards for a query: a ward number, else exact spelling, else a spelling that differs only in vowels (Yerwada, Yerawada). */
export function findWards(wards, query) {
  const no = query.trim().match(/^(?:ward|prabhag)?\s*(?:no\.?)?\s*0*(\d{1,2})$/i);
  if (no) return wards.filter((w) => w.no === Number(no[1]));
  const by = (loose) => wards.filter((w) => w.terms.some((t) => matches(t, query, loose)));
  const exact = by(false);
  return exact.length || words(query).join('').length < 5 ? exact : by(true);
}

const form = globalThis.document?.getElementById('ward-form');
if (form) {
  const cards = [...document.querySelectorAll('#ward-list > article')];
  const wards = cards.map((el) => ({ el, no: Number(el.id.slice(5)), terms: [...el.querySelectorAll('h3, li strong, .ward-areas span')].map((n) => n.textContent) }));
  const show = () => {
    const q = form.elements.q.value.trim();
    const hits = q ? findWards(wards, q) : wards;
    for (const w of wards) w.el.hidden = !hits.includes(w);
    document.getElementById('ward-status').textContent = !q ? `Showing all ${wards.length} wards.`
      : hits.length ? `${hits.length === 1 ? '1 ward matches' : `${hits.length} wards match`} "${q}".`
        : `Nothing matches "${q}". Try a bigger area nearby, or call PMC on 1800 103 0222.`;
  };
  form.addEventListener('input', show);
  form.addEventListener('submit', (e) => { e.preventDefault(); show(); });
  // A link to a ward (from a ward office) must work even while the list is filtered.
  addEventListener('hashchange', () => { const el = document.getElementById(location.hash.slice(1)); if (el?.hidden) { form.reset(); show(); el.scrollIntoView(); } });
  show(); // the browser may restore an earlier search on reload
}
