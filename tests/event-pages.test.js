import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = (p) => readFileSync(p, 'utf8');
const feed = JSON.parse(read('public/calendar/events.json'));
test('events feed rows carry a source, a page, a calendar file and a text copy', () => {
  assert.equal(feed.count, feed.events.length);
  for (const e of feed.events) {
    assert.match(e.source_url, /^https:\/\//);
    assert.ok(existsSync(`public/events/${e.id}/index.html`), e.id);
    assert.ok(existsSync(`public/calendar/${e.id}.md`), e.id);
    assert.ok(existsSync(`public/calendar/event-${e.id}.ics`), e.id);
  }
});
test('event pages carry Event markup only when checked against the source', () => {
  for (const e of feed.events) {
    const html = read(`public/events/${e.id}/index.html`);
    assert.equal(html.includes('"@type":"Event"'), e.status === 'listed-on-source', e.id);
  }
});
test('calendar page lists only checked plans and /calender redirects to it', () => {
  const html = read('public/calendar/index.html');
  for (const e of feed.events.filter((x) => x.status !== 'listed-on-source')) assert.ok(!html.includes(`id="p-${e.id}"`), e.id);
  assert.match(read('public/_redirects'), /^\/calender \/calendar\/ 301$/m);
});
test('fitness page and sitemap', () => {
  assert.ok(existsSync('public/events/fitness/index.html'));
  const sm = read('public/sitemap.xml');
  assert.match(sm, /<loc>https:\/\/peakpune\.com\/events\/fitness\/<\/loc><lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.match(sm, /<loc>https:\/\/peakpune\.com\/calendar\/<\/loc>/);
});
