import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, sunDirection } from '../public/moon/moon.js';
import { moonIllumination } from '../public/lib/astro.js';

const { phases } = JSON.parse(readFileSync(new URL('../data/sky/events.json', import.meta.url), 'utf8'));

test('3D Moon: sunlight matches the published phase times', () => {
  const want = { 'New Moon': [0, -1], 'First Quarter': [1, 0], 'Full Moon': [0, 1], 'Last Quarter': [-1, 0] }; // x: right as seen from Pune, z: towards us
  assert.ok(phases.length > 8);
  for (const p of phases) {
    const [x, , z] = sunDirection(moonIllumination(new Date(`${p.t.replace(' ', 'T').slice(0, 16)}:00+05:30`)).phase);
    const [wx, wz] = want[p.phase];
    assert.ok(Math.hypot(x - wx, z - wz) < 0.12, `${p.phase} ${p.t}: ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
});

test('3D Moon: text gives the Pune date, phase and times', () => {
  assert.match(describe(new Date('2026-12-24T01:30:00Z')), /24 Dec: full moon, (99|100)% lit\. In Pune it .*rises about \d+:\d\d/);
});
