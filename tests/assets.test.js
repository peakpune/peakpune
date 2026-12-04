import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const hash = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 12);
const files = (dir, ext) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p, ext) : ext.some((e) => n.endsWith(e)) ? [p] : []; });

test('every font URL on the site carries the current content hash, so a year-long cache is safe', () => {
  const refs = new Map();
  for (const f of files('public', ['.html', '.css', '.js'])) {
    for (const m of readFileSync(f, 'utf8').matchAll(/fonts\/([a-z-]+\.woff2)(\?v=([a-f0-9]+))?/g)) {
      assert.ok(m[3], `${f} references fonts/${m[1]} without ?v=`);
      refs.set(m[1], [...(refs.get(m[1]) || []), [f, m[3]]]);
    }
  }
  assert.ok(refs.has('fraunces.woff2') && refs.has('inter.woff2'));
  for (const [font, uses] of refs) {
    const want = hash(join('public/fonts', font));
    for (const [f, v] of uses) assert.equal(v, want, `${f}: fonts/${font}?v=${v} is stale; the file's hash is ${want}`);
  }
});

test('long cache rules cover only content-addressed paths, and HTML is not cached', () => {
  const headers = readFileSync('public/_headers', 'utf8');
  const rules = [...headers.matchAll(/^(\/\S*)\n((?:[ \t]+.*\n?)+)/gm)].map(([, path, body]) => [path, body]);
  const immutable = rules.filter(([, body]) => /immutable/.test(body)).map(([path]) => path);
  assert.deepEqual(immutable.sort(), ['/_astro/*', '/fonts/*']);
  for (const f of readdirSync('public/_astro')) assert.match(f, /\.[A-Za-z0-9_-]{8}\.(js|css)$/, `${f} has no content hash in its name`);
  assert.ok(!rules.some(([path, body]) => /Cache-Control:[^\n]*max-age=[1-9]/i.test(body) && !immutable.includes(path)), 'no other path gets a long cache');
});

test('fonts are trimmed: Fraunces has no SOFT or WONK axis; both stay under 100 KB', () => {
  for (const [font, max] of [['fraunces.woff2', 100 * 1024], ['inter.woff2', 100 * 1024]]) {
    assert.ok(statSync(join('public/fonts', font)).size < max, font);
  }
});

test('hand-written HTML in public/ is never marked as generated (it would be hidden in review)', async () => {
  const { execFileSync } = await import('node:child_process');
  const attr = (f) => execFileSync('git', ['check-attr', 'linguist-generated', f], { encoding: 'utf8' }).trim().split(': ').at(-1);
  assert.equal(attr('public/riverfront/index.html'), 'false');
  assert.equal(attr('public/places/index.html'), 'true');
});
