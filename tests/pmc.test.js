import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findWards } from '../public/pmc.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const raw = read('../data/pmc/pmc.json'), d = JSON.parse(raw), html = read('../public/pmc/index.html');
const seats = d.wards.flatMap((w) => w.corporators);
const count = (f) => seats.filter(f).length;

test('PMC data matches the official totals', () => {
  assert.deepEqual(d.wards.map((w) => w.no), Array.from({ length: 41 }, (_, i) => i + 1));
  assert.equal(seats.length, 165);
  assert.deepEqual(['BJP', 'NCP', 'Congress', 'NCP (Sharadchandra Pawar)', 'Shiv Sena (UBT)'].map((p) => count((c) => c.party === p)), [119, 27, 15, 3, 1]);
  assert.equal(count((c) => c.reserved.includes('women')), 83);
  assert.equal(d.wards.reduce((n, w) => n + w.population, 0), 3481359);
  assert.deepEqual(d.offices.flatMap((o) => o.wards).sort((a, b) => a - b), d.wards.map((w) => w.no));
  for (const w of d.wards) assert.ok(d.offices.find((o) => o.id === w.office).wards.includes(w.no) && w.areas.length > 5);
});

test('the page lists every corporator without JavaScript and no personal contact details', () => {
  for (const c of seats) assert.ok(html.includes(`<strong>${c.name}</strong>`), c.name);
  assert.doesNotMatch(raw, /(?:\+91|\b)[ -]?[6-9]\d{9}\b/); // mobile numbers
  for (const [e] of raw.matchAll(/[\w.]+@[\w.]+/g)) assert.match(e, /@punecorporation\.org$/);
});

test('the hierarchy shows both sides, every committee and every ward office', () => {
  const org = html.slice(html.indexOf('id="hierarchy"'), html.indexOf('id="leaders"'));
  for (const n of [...d.leaders.filter((l) => l.post !== 'Standing Committee chair').map((l) => l.name), ...d.committees.map((c) => c.chair), ...d.offices.map((o) => o.officer)]) assert.ok(org.includes(n), n);
});

test('ward finder: areas, spellings, people and ward numbers', () => {
  const wards = d.wards.map((w) => ({ no: w.no, terms: [w.name, ...w.areas, ...w.corporators.map((c) => c.name)] }));
  const find = (q) => findWards(wards, q).map((w) => w.no);
  for (const [q, no] of [['Kharadi', 4], ['viman nagar', 3], ['Vimannagar', 3], ['Wadgaon Sheri', 5], ['Yerwada', 6], ['Yerawada', 6], ['baner', 9], ['Koregaon Park', 14], ['Magarpatta', 17], ['Nagpure', 35], ['Kothrud', 31], ['Hadapsar', 16]]) assert.ok(find(q).includes(no), `${q}: ${find(q)}`);
  assert.deepEqual(find('ward 04'), [4]); assert.deepEqual(find('38'), [38]);
  assert.ok(!find('aundh').includes(14)); // "Mundhwa" is not Aundh
  assert.deepEqual(find('zzzzzz'), []); assert.deepEqual(find('!!'), []);
});
