import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bestWindow, grade, laps, runHours, time } from '../public/run.js';

test('run grades: heat, rain and bad air each count, and unknown air is never "good"', () => {
  const ok = { feels: 18, rain: 0, aqi: 80 };
  assert.equal(grade(ok), 0);
  assert.deepEqual([{ feels: 29 }, { rain: 40 }, { aqi: 140 }, { aqi: null }].map((x) => grade({ ...ok, ...x })), [1, 1, 1, 1]);
  assert.deepEqual([{ feels: 34 }, { rain: 60 }, { aqi: 151 }].map((x) => grade({ ...ok, ...x })), [2, 2, 2]);
});

test('run hours: next 24 hours in Pune time, no late night, best window stays together', () => {
  const t = Array.from({ length: 48 }, (_, i) => `2026-12-${27 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
  const forecast = { hourly: { time: t, apparent_temperature: t.map((_, i) => (i % 24 < 9 ? 15 : 28)), precipitation_probability: t.map(() => 0) } };
  const air = { hourly: { time: t, us_aqi: t.map((_, i) => (i % 24 === 6 || i % 24 === 7 ? 70 : 130)) } };
  const hours = runHours(forecast, air, new Date('2026-12-27T14:30:00+05:30'));
  assert.equal(hours[0].hour, 15);
  assert.ok(hours.every((h) => h.hour >= 5 && h.hour <= 21) && hours.length === 17);
  assert.deepEqual(bestWindow(hours).map((h) => h.hour), [6, 7]);
  assert.equal(bestWindow(runHours(undefined, undefined, new Date())), null);
  assert.ok(runHours(forecast, undefined, new Date('2026-12-27T14:30:00+05:30')).every((h) => h.aqi === null && h.grade > 0));
});

test('run planner: laps and times', () => {
  assert.deepEqual(laps(5.73, 10), { n: 2, km: 11.46 });
  assert.deepEqual(laps(9.47, 3), { n: 1, km: 9.47 });
  assert.equal(time(5 * 420), '35:00'); assert.equal(time(21.0975 * 420), '2:27:41'); assert.equal(time(3599.6), '1:00:00');
});

test('/run/ lists every loop, links the club, and says who organises runs', () => {
  const html = readFileSync(new URL('../public/run/index.html', import.meta.url), 'utf8');
  assert.equal(html.match(/data-name="/g).length, 8);
  assert.match(html, /id="baddies"/);
  assert.match(readFileSync(new URL('../public/baddies/index.html', import.meta.url), 'utf8'), /href="\/run\/#baddies"/);
  assert.match(html, /Peak Pune does not organise runs/); assert.doesNotMatch(html, /undefined|NaN/);
});

test('the 5 mile line names the two nearest loops with their real distances, on both pages', () => {
  for (const p of ['run', 'outdoors/running-routes-in-pune']) {
    const html = readFileSync(new URL(`../public/${p}/index.html`, import.meta.url), 'utf8');
    assert.match(html, /5 mile \(8 km\) loop\? The closest are <a href="\/outdoors\/koregaon-park-kalyani-nagar-loop\/">[^<]+<\/a>, 8\.62 km \(5\.4 miles\), and <a href="\/outdoors\/sppu-campus-loop\/">[^<]+<\/a>, 7\.03 km \(4\.4 miles\)\./);
  }
});
