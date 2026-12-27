import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hit, wrap } from '../public/ring.js';

test('ring: a tap finds the front plate, names wrap, and both pages load it', () => {
  const back = { i: 0, x: 0, y: 0, w: 0.2, h: 0.1, depth: 9 }, front = { ...back, i: 1, x: 0.1, depth: 6 };
  assert.equal(hit([back, front], 0.05, 0).i, 1);
  assert.equal(hit([back, front], -0.15, 0).i, 0);
  assert.equal(hit([back, front], 0.9, 0), null);
  assert.deepEqual(wrap('100 Gram Protein club & recipes', 13), ['100 Gram', 'Protein club', '& recipes']);
  for (const page of ['groups', 'links']) assert.match(readFileSync(new URL(`../public/${page}/index.html`, import.meta.url), 'utf8'), /src="\/ring\.js/);
});
