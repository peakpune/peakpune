// /run/: the best hours to run in the next day, and a lap and pace planner. The rules are shown on the page.
import { airUrl, clock, forecastUrl, parseLocal } from './lib/pune-now-model.js';

const GRADES = ['Good', 'Okay', 'Better to wait'];
/** 0 good, 1 okay, 2 better to wait. A missing air reading can never be "good". */
export function grade({ feels, rain, aqi }) {
  if (feels > 32 || rain >= 60 || aqi > 150) return 2;
  return feels <= 26 && rain < 30 && aqi !== null && aqi <= 100 ? 0 : 1;
}
/** The next 24 hours, 5 am to 10 pm, from the two Open-Meteo answers. */
export function runHours(forecast, air, now) {
  const f = forecast?.hourly ?? {}, a = air?.hourly ?? {};
  const aqi = new Map((a.time ?? []).map((t, i) => [t, a.us_aqi?.[i] ?? null]));
  return (f.time ?? []).flatMap((time, i) => {
    const at = parseLocal(time), feels = f.apparent_temperature?.[i], hour = Number(time.slice(11, 13));
    if (!at || typeof feels !== 'number' || hour < 5 || hour > 21 || at <= now || at - now > 86_400_000) return [];
    const h = { at, hour, feels, rain: f.precipitation_probability?.[i] ?? 0, aqi: aqi.get(time) ?? null };
    return [{ ...h, grade: grade(h) }];
  });
}
/** The best single hour, widened to its neighbours of the same grade, up to three hours. */
export function bestWindow(hours) {
  const cost = (h) => h.grade * 100 + (h.aqi ?? 150) / 50 + Math.abs(h.feels - 16) / 5 + h.rain / 25;
  if (!hours.length) return null;
  let from = hours.reduce((b, h, i) => (cost(h) < cost(hours[b]) ? i : b), 0), to = from;
  const joins = (i, j) => hours[j] && hours[j].grade === hours[i].grade && Math.abs(hours[j].at - hours[i].at) === 3_600_000;
  while (to - from < 2) {
    const before = joins(from, from - 1), after = joins(to, to + 1);
    if (!before && !after) break;
    if (before && (!after || cost(hours[from - 1]) <= cost(hours[to + 1]))) from--; else to++;
  }
  return hours.slice(from, to + 1);
}
/** Seconds as 42:10 or 1:05:00. */
export function time(seconds) {
  const s = Math.round(seconds), h = Math.floor(s / 3600), two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
/** Whole laps closest to the target distance, at least one. */
export function laps(loopKm, targetKm) {
  const n = Math.max(1, Math.round(targetKm / loopKm));
  return { n, km: Math.round(n * loopKm * 100) / 100 };
}

const root = globalThis.document?.getElementById('run-plan');
if (root) {
  const loop = root.querySelector('#run-loop'), far = root.querySelector('#run-far'), pace = root.querySelector('#run-pace');
  const out = document.getElementById('run-answer'), races = document.getElementById('run-races'), dot = document.getElementById('run-dot');
  const show = () => {
    const each = Number(pace.value), { n, km } = laps(Number(loop.value), Number(far.value)), name = loop.selectedOptions[0].dataset.name;
    pace.setAttribute('aria-valuetext', `${time(each)} per kilometre`);
    document.getElementById('run-pace-text').textContent = `${time(each)} per km`;
    out.textContent = `${n} ${n === 1 ? 'lap' : 'laps'} of the ${name} is ${km} km. That takes about ${time(km * each)}.`;
    races.textContent = `At this pace: 5K in ${time(5 * each)}, 10K in ${time(10 * each)}, half marathon in ${time(21.0975 * each)}, marathon in ${time(42.195 * each)}.`;
    // The dot runs your laps (five at most), quicker for a quicker pace, then stops.
    dot.getAnimations().forEach((a) => a.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) dot.animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], { duration: each * 8, iterations: Math.min(n, 5) });
  };
  for (const el of [loop, far, pace]) el.addEventListener('input', show);
  show();

  const ask = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(8000), credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  // Same service and place as the home page strip, but hour by hour for two days.
  const hourly = (url, fields) => { const u = new URL(url); for (const k of ['current', 'daily', 'hourly']) u.searchParams.delete(k); u.searchParams.set('hourly', fields); u.searchParams.set('forecast_days', '2'); return u; };
  const best = document.getElementById('run-best'), list = document.getElementById('run-hours');
  Promise.allSettled([ask(hourly(forecastUrl(), 'apparent_temperature,precipitation_probability')), ask(hourly(airUrl(), 'us_aqi'))]).then(([f, a]) => {
    const hours = runHours(f.value, a.value, new Date()), pick = bestWindow(hours);
    if (!pick) { best.textContent = 'The forecast did not load. Early morning is usually the coolest time to run.'; return; }
    const end = new Date(pick.at(-1).at.getTime() + 3_600_000), range = (k) => { const v = pick.map((h) => Math.round(h[k])), lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? lo : `${lo} to ${hi}`; };
    const day = (d) => new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' }).format(d);
    const air = pick.every((h) => h.aqi !== null) ? `AQI ${range('aqi')}` : 'air quality not available';
    best.textContent = `${['Best time', 'Best of the next day, but only okay', 'No good hour in the next day. The least bad is'][pick[0].grade]}: ${day(pick[0].at)}, ${clock(pick[0].at)} to ${clock(end)}. Feels like ${range('feels')}°C, ${range('rain')}% chance of rain, ${air}.`;
    list.replaceChildren(...hours.map((h) => {
      const li = document.createElement('li');
      li.className = `run-${h.grade}`;
      const line = (tag, text) => li.append(Object.assign(document.createElement(tag), { textContent: text }));
      line('strong', clock(h.at)); line('span', GRADES[h.grade]); line('small', `${Math.round(h.feels)}°C, AQI ${h.aqi === null ? '?' : Math.round(h.aqi)}${h.rain >= 30 ? `, rain ${h.rain}%` : ''}`);
      return li;
    }));
  });
}
