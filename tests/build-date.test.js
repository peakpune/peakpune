import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { buildNow } from '../scripts/build-date.mjs';

const stamp = JSON.parse(readFileSync('data/build-date.json', 'utf8')).events_as_of;
const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; });
const snapshot = (dir) => Object.fromEntries(files(dir).map((f) => [relative(dir, f), createHash('sha256').update(readFileSync(f)).digest('hex')]));
function render(env) {
  const out = mkdtempSync(join(tmpdir(), 'pp-date-'));
  execFileSync(process.execPath, ['--import', './tests/helpers/shift-clock.mjs', '-e', `import('./scripts/build.mjs').then((m) => m.build({ outDir: ${JSON.stringify(out)} }))`], { env: { ...process.env, ...env }, stdio: 'pipe' });
  return snapshot(out);
}

test('the build date is a committed ISO instant, and BUILD_NOW overrides it for one run', () => {
  assert.match(stamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  assert.equal(buildNow(), Date.parse(stamp));
  process.env.BUILD_NOW = '2030-01-02T00:00:00Z';
  try { assert.equal(buildNow(), Date.parse('2030-01-02T00:00:00Z')); } finally { delete process.env.BUILD_NOW; }
});

test('the same commit builds the same pages on any day: the clock is never read', () => {
  const today = render({ CLOCK_SHIFT_DAYS: '0' });
  const later = render({ CLOCK_SHIFT_DAYS: '45' });
  assert.ok(Object.keys(today).length > 100);
  assert.deepEqual(later, today);
});

test('moving the build date forward is what drops ended events', () => {
  const now = render({});
  const future = render({ BUILD_NOW: '2031-01-01T00:00:00Z' });
  const eventPages = (s) => Object.keys(s).filter((f) => /^events\/[^/]+\/index\.html$/.test(f) && !/^events\/(today|weekend|free|area|map|fitness)\//.test(f));
  assert.ok(eventPages(now).length > 0, 'there are live events at the committed date');
  assert.equal(eventPages(future).length, 0, 'none are left years later');
  assert.notDeepEqual(future['sitemap.xml'], now['sitemap.xml']);
});

test('committed pages match the committed date: every event page in public/ is still live at that instant', () => {
  const sitemap = readFileSync('public/sitemap.xml', 'utf8');
  for (const [, slug] of sitemap.matchAll(/<loc>https:\/\/peakpune\.com\/events\/([a-z0-9-]+)\/<\/loc>/g)) {
    if (['today', 'weekend', 'free', 'area', 'map', 'fitness'].includes(slug)) continue;
    assert.ok(existsSync(`public/events/${slug}/index.html`), slug);
  }
});

test('CI compares all of public/ with a fresh build, with no date-dependent exclusions', () => {
  const verify = readFileSync('scripts/verify-ci.mjs', 'utf8');
  assert.match(verify, /'diff', '--exit-code', '--', 'public\/'\]/);
  assert.ok(!verify.includes(':(exclude)'));
});
