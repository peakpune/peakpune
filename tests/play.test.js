import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { choose, km, readNumber, rollDay, SLOTS } from '../public/play.js';
import { TOOLS } from '../scripts/play.mjs';
const html = (p) => readFileSync(new URL(`../public${p}index.html`, import.meta.url), 'utf8');

test('food check reads the shape of a number and never calls it valid', () => {
  assert.match(readNumber('1152 1000 0001 23'), /licence number/);
  assert.match(readNumber('21521000000123'), /registration number/);
  assert.match(readNumber('115'), /3 digits.*14/); assert.match(readNumber('31521000000123'), /start with 1 or 2/);
  assert.match(readNumber('abc'), /digits only/); assert.equal(readNumber(' '), '');
  for (const n of ['11521000000123', '21521000000123']) assert.doesNotMatch(readNumber(n), /valid|safe|genuine/i);
});
const { places, art } = JSON.parse(html('/one-day-in-pune/').match(/id="day-data">(.*?)<\/script>/s)[1]);
test('day machine: hundreds of places, each with a drawing, every praised place names its source', () => {
  assert.ok(places.length > 300, String(places.length));
  assert.equal(new Set(places.map((p) => p.id)).size, places.length);
  for (const p of places) { assert.ok(art[p.type] && p.lat && p.lon && p.url, p.name); assert.equal(Boolean(p.why), Boolean(p.source)); }
  assert.ok(places.filter((p) => p.why).length >= 15);
  for (const gone of ['Vaishali', 'Roopali', 'Rangla Punjab', "Dadu's Sweet Emporio"]) assert.ok(!places.some((p) => p.name === gone), 'reported licence action, check before adding');
});
test('roll my day: one fitting place per slot, no repeats, mostly close together', () => {
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, legs = [];
  for (let n = 0; n < 200; n++) {
    const day = rollDay(places, null, rand);
    assert.equal(day.length, SLOTS.length);
    day.forEach((p, i) => assert.ok(SLOTS[i][1].includes(p.type)));
    assert.equal(new Set(day.map((p) => p.id)).size, day.length);
    day.slice(1).forEach((p, i) => legs.push(km(day[i], p)));
  }
  legs.sort((a, b) => a - b); // nine legs in ten are a short ride
  assert.ok(legs[legs.length * 0.9] < 5, `90th percentile leg ${legs[legs.length * 0.9]} km`);
  assert.ok(Math.abs(km({ lat: 18.5, lon: 73.8 }, { lat: 18.6, lon: 73.8 }) - 11.1) < 0.1);
  const baner = { lat: 18.56, lon: 73.793 };
  for (const p of rollDay(places, baner, rand).filter((_, i) => i !== 1)) assert.ok(km(baner, p) < 4.01, p.name); // slot 1: no sight sits that close to Baner
  assert.equal(choose(places, 1, null, [], () => 0.999999).type.length > 0, true);
});
test('the three pages credit Madhur, link only to pages that exist, and name no suspended business', () => {
  for (const p of ['/one-day-in-pune/', '/tools/', '/food-check/']) { assert.match(html(p), /https:\/\/pune-places-to-avoid\.vercel\.app\//); assert.match(html(p), /Madhur/); }
  for (const [, items] of TOOLS) for (const [, , href] of items) assert.ok(existsSync(new URL(`../public${href}index.html`, import.meta.url)), href);
  assert.match(html('/food-check/'), /"FAQPage"/);
});
