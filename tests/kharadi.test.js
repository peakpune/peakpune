import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nearest, distanceLabel } from '../public/kharadi.js';

const data = JSON.parse(readFileSync(new URL('../data/kharadi/places.json', import.meta.url), 'utf8'));
const html = readFileSync(new URL('../public/kharadi/index.html', import.meta.url), 'utf8');

test('near my office: only the chosen kind, closest first, real metres', () => {
  const office = { lat: 18.55, lon: 73.95 };
  const rows = nearest([
    { name: 'far', type: 'cafe', lat: 18.56, lon: 73.95, osm: 'node/1' },
    { name: 'gym', type: 'gym', lat: 18.55, lon: 73.95, osm: 'node/2' },
    { name: 'near', type: 'cafe', lat: 18.551, lon: 73.95, osm: 'node/3' },
  ], office, 'cafe');
  assert.deepEqual(rows.map((r) => r.name), ['near', 'far']);
  assert.ok(Math.abs(rows[1].m - 1106) < 5);
  assert.equal(distanceLabel(111), 'about 100 m'); assert.equal(distanceLabel(1106), 'about 1.1 km');
});

test('/kharadi/ lists every place and office choice without JavaScript, each linked to its source', () => {
  for (const p of data.places) { assert.match(p.osm, /^(node|way)\/\d+$/); assert.ok(html.includes(`openstreetmap.org/${p.osm}"`), p.name); }
  for (const o of data.offices) assert.ok(html.includes(`<option value="${o.id}">`), o.id);
  assert.equal(new Set(data.places.map((p) => p.osm)).size, data.places.length);
  assert.match(html, /Peak Pune did not visit or rank these places/);
});
