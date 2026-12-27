import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : n === 'index.html' ? [p] : []; });
const pages = walk('public').map((f) => [f, readFileSync(f, 'utf8')]);
// Text in <script> and <template> is not page content.
const visible = (html) => html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<template\b[\s\S]*?<\/template>/g, '');

// WCAG 2 contrast ratio between two #rrggbb colours.
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const tokens = readFileSync('public/tokens.css', 'utf8');
const token = (name) => tokens.match(new RegExp(`--${name}:(#[0-9A-Fa-f]{6})`))[1];

test('every page has exactly one main landmark and one h1', () => {
  assert.ok(pages.length > 100);
  for (const [f, html] of pages) {
    const v = visible(html);
    assert.equal((v.match(/<main[\s>]/g) || []).length, 1, `${f}: main landmarks`);
    assert.equal((v.match(/<h1[\s>]/g) || []).length, 1, `${f}: h1 count`);
  }
});

test('heading levels never skip (h1 then h3 leaves screen-reader users without the section in between)', () => {
  const skipped = [];
  for (const [f, html] of pages) {
    let prev = 0;
    for (const [, level] of visible(html).matchAll(/<h([1-6])[\s>]/g)) {
      if (+level > prev + 1 && prev !== 0) skipped.push(`${f}: h${prev} then h${level}`);
      prev = +level;
    }
  }
  assert.deepEqual(skipped, []);
});

test('navigation landmarks on a page have different names', () => {
  for (const [f, html] of pages) {
    const names = [...visible(html).matchAll(/<nav\b[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]);
    const repeated = names.filter((n, i) => names.indexOf(n) !== i);
    assert.deepEqual([...new Set(repeated)], [], `${f}: repeated nav landmark names`);
  }
});

test('small text on the Haldi and Clay blocks meets the 4.5:1 contrast minimum', () => {
  const ink = token('ink'), haldi = token('haldi'), clay = token('clay'), brickDark = token('brick-dark');
  assert.ok(contrast(brickDark, haldi) >= 4.5, `brick-dark on Haldi is ${contrast(brickDark, haldi).toFixed(2)}`);
  assert.ok(contrast(brickDark, clay) >= 4.5, `brick-dark on Clay is ${contrast(brickDark, clay).toFixed(2)}`);
  assert.ok(contrast(ink, haldi) >= 4.5 && contrast(ink, clay) >= 4.5);
  // Brand brick on those blocks is NOT enough for body text, which is why links there use ink.
  assert.ok(contrast(token('brick'), haldi) < 4.5);
  const sky = readFileSync('public/sky/index.html', 'utf8');
  assert.match(sky, /\.safety a,\.provenance \.note a\{color:var\(--ink\)\}/);
  assert.match(readFileSync('scripts/sky/render.py', 'utf8'), /\.safety a,\.provenance \.note a\{color:var\(--ink\)\}/, 'the quarterly generator keeps the fix');
  const idEyebrow = readFileSync('public/meetups/index.html', 'utf8').match(/\.card-id \.id-eyebrow\{color:(#[0-9A-Fa-f]{6})\}/)[1];
  assert.ok(contrast(idEyebrow, '#FBF4E6') >= 4.5, `club card label is ${contrast(idEyebrow, '#FBF4E6').toFixed(2)}`);
});

test('the event venue plot keeps its numbered links reachable', () => {
  const html = readFileSync('public/events/map/index.html', 'utf8');
  const svg = html.match(/<svg class="evmap"[^>]*>/);
  if (svg) assert.ok(!/role="img"/.test(svg[0]), 'role="img" would hide the links inside the plot from assistive technology');
});

test('/riverfront/: stretches can be opened from the keyboard, and the page links home', () => {
  const html = readFileSync('public/riverfront/index.html', 'utf8');
  assert.match(html, /<h2><button type="button">\$\{s\.name\}<\/button>/);
  assert.match(html, /<div class="kicker"><a href="\/">/);
  assert.match(html, /\.card h2 button:focus-visible/);
});

test('map pins have a tap area larger than the visible dot', () => {
  assert.match(tokens, /\.map-pin::after\{content:"";position:absolute;inset:-5px/);
});

test('motion: only for people who have not asked for less, and never fighting the hover lift', () => {
  const css = tokens;
  const block = css.slice(css.indexOf('@media (prefers-reduced-motion:no-preference){'));
  assert.ok(block.length > 100, 'the motion block exists');
  // Every animation and page transition lives inside the no-preference block.
  const outside = css.slice(0, css.indexOf('@media (prefers-reduced-motion:no-preference){'));
  assert.doesNotMatch(outside, /@keyframes|animation:(?!none)|@view-transition\{navigation:auto/);
  // "Reduce motion" switches off animations and page transitions as well as transitions.
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\*,::before,::after\{transition:none!important;animation:none!important;[^}]*\}@view-transition\{navigation:none\}\}/);
  // The scroll reveal moves `translate`, so the hover lift (`transform`) keeps working on revealed cards.
  const rise = block.match(/@keyframes pp-rise\{[^}]*\}[^}]*\}/)[0];
  assert.match(rise, /translate:/); assert.doesNotMatch(rise, /transform/);
  // Nothing is hidden unless app.js runs and motion is welcome, and then only below the first screen. The main heading is never animated.
  assert.doesNotMatch(outside, /pre-rise/);
  for (const [f, html] of pages) assert.doesNotMatch(html, /class="[^"]*pre-rise/, f);
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /prefers-reduced-motion: reduce/); assert.match(app, /top > innerHeight\) \{ el\.classList\.add\('pre-rise'\)/);
  assert.doesNotMatch(block, /(^|[,{\s])h1[\s,{]/);
});
