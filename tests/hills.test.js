import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLS, ROWS, heightAt, readTerrain, toXZ, withoutOverlap } from '../public/hills/hills.js';

const read = (p) => readFileSync(new URL(p, import.meta.url));
const { treks, city } = JSON.parse(read('../data/hills/hills.json'));
const file = read('../public/hills/terrain.bin.gz');
const cells = await readTerrain(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const isWater = (lat, lon) => cells[Math.floor((20 - lat) * 360) * COLS + Math.floor((lon - 73.15) * 360)] >> 15 === 1;

test('terrain has real ground: city, coast plain, lake and summits where they should be', async () => {
  assert.equal(cells.length, COLS * ROWS);
  assert.ok(Math.abs(heightAt(cells, 18.5194, 73.8553) - 560) < 30, 'central Pune is about 560 m');
  assert.ok(heightAt(cells, 18.74, 73.2) < 200, 'the Konkan side is low');
  assert.ok(heightAt(cells, 19.60031, 73.71095) > 1450, 'Kalsubai is the high point');
  assert.ok(isWater(18.42, 73.74) || isWater(18.43, 73.76) || isWater(18.435, 73.765), 'Khadakwasla lake is water');
  assert.equal((await readTerrain(cells.buffer)).length, cells.length); // already unpacked on the way
  await assert.rejects(readTerrain(new ArrayBuffer(10)));
});

test('every fort and hill stands above the land around it', () => {
  for (const p of [...treks, ...city]) {
    const ring = Array.from({ length: 16 }, (_, i) => heightAt(cells, p.lat + 0.03 * Math.sin(i * Math.PI / 8), p.lon + 0.03 * Math.cos(i * Math.PI / 8)));
    assert.ok(heightAt(cells, p.lat, p.lon) > ring.sort((a, b) => a - b)[8], p.slug);
  }
  assert.ok(toXZ(20, 73.2)[1] < toXZ(18, 73.2)[1]); // north is away from the viewer
});

test('labels never overlap, and the first one wins', () => {
  const box = (left) => ({ left, right: left + 10, top: 0, bottom: 10 });
  assert.deepEqual(withoutOverlap([box(0), box(5), box(12)]).map((b) => b.left), [0, 12]);
});

test('the page lists every place, credits the sources, and trek pages link to it', () => {
  const html = read('../public/outdoors/3d-map/index.html').toString();
  for (const p of [...treks, ...city]) assert.ok(html.includes(`data-fly="${p.slug}"`), p.slug);
  assert.match(html, /© DLR e\.V\. 2010-2014/); assert.match(html, /OpenStreetMap contributors/); assert.doesNotMatch(html, /undefined|null km|punetrekkers\.com/);
  assert.ok(read('../public/outdoors/rajgad-fort/index.html').toString().includes('/outdoors/3d-map/#rajgad-fort'));
});
