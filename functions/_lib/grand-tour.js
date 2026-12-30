// Reads what Pune City Police and the race organisers have published. It links to them and never rewrites or guesses.
const POLICE = 'https://admin.punepolice.gov.in/api/PressRelease?page=';
const PAGES = 8; // ten notices a page, about two weeks
const SLUGS = ['schedule', 'press-release-season-2', 'season-02-stage-1-ladies-club-nanded-city', 'season-02-stage-2-baramati-saswad', 'season-02-stage-3-junnar-rajgurunagar', 'season-02-stage-4-alandi-lonavala', 'season-02-stage-5-lonavala-hinjewadi', 'season-02-stage-6-pcmc-pmc'];
const RACE = /ग्र[ँंॅ]*[ _-]*[ॅँं]*ड\s*(चॅलेंज\s*)?टू[अ]?र|सायकल|सायकलिंग|grand\s*(challenge\s*)?tour|\bpgt\b|cycl/i;
const TRAFFIC = /वाहतूक|वाहतुक|ट्र[ॅ]?फिक|traffic/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Traffic and race notices out of the police press list, newest first, race notices on top. */
export function pickNotices(rows) {
  const seen = new Set();
  return rows.filter((r) => typeof r?.title === 'string' && /^https:\/\/admin\.punepolice\.gov\.in\/files\//.test(r.file) && !seen.has(r.id) && seen.add(r.id)).map((r) => {
    const [, d, m, y] = /^(\d{2})-(\w{3})-(\d{4})/.exec(r.created_at) ?? [];
    const text = `${r.title} ${r.title_mr ?? ''}`;
    return { id: Number(r.id), title: r.title.replace(/\s+/g, ' ').trim().slice(0, 240), date: d ? `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${d}` : null, url: r.file, race: RACE.test(text), traffic: TRAFFIC.test(text) };
  }).filter((n) => n.race || n.traffic).sort((a, b) => b.race - a.race || b.id - a.id).slice(0, 12).map(({ id, traffic, ...n }) => n);
}

export async function grandTourNews(get = fetch, now = new Date()) {
  const read = async (url) => {
    const r = await get(url, { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; city-guide)' }, signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  const [first, ...rest] = await Promise.allSettled([...Array(PAGES)].map((_, i) => read(POLICE + (i + 1))));
  const race = await read(`https://punegrandtour.in/wp-json/wp/v2/pages?slug=${SLUGS.join(',')}&per_page=20&_fields=slug,link,modified_gmt`).catch(() => null);
  const rows = [first, ...rest].flatMap((p) => (p.status === 'fulfilled' && Array.isArray(p.value?.data) ? p.value.data : []));
  const police = first.status === 'fulfilled' && Array.isArray(first.value?.data); // without the newest page we must not say "no notice"
  const organisers = Array.isArray(race);
  const body = { checked: now.toISOString(), police, organisers, notices: pickNotices(rows), pages: organisers ? race.filter((p) => SLUGS.includes(p.slug)).map((p) => ({ slug: p.slug, url: `https://punegrandtour.in/${p.slug}/`, changed: `${p.modified_gmt}Z` })).sort((a, b) => b.changed.localeCompare(a.changed)) : [] };
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${police && organisers ? 600 : 60}` } });
}
