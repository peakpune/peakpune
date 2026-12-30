import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { grandTourNews, pickNotices } from '../functions/_lib/grand-tour.js';
import { stagesFor } from '../public/grand-tour.js';
import { gtMain, rideTime } from '../scripts/grand-tour.mjs';

const tour = JSON.parse(readFileSync('data/grand-tour/stages.json', 'utf8')), html = readFileSync('public/grand-tour/index.html', 'utf8');
const row = (id, title, extra = {}) => ({ id, title, created_at: '28-Dec-2026 12:36:35', file: `https://admin.punepolice.gov.in/files/PressRelease/${id}.pdf`, ...extra });

test('police list: traffic and race notices only, race first, no foreign links', () => {
  const got = pickNotices([row(5, 'Crime Unit-2 Press Note'), row(9, 'वाहतूक शाखा सीडीओ चौक येथील वाहतुकीत बदल'), row(7, 'पुणे ग्रँड टूर सायकल स्पर्धा'), row(7, 'पुणे ग्रँड टूर सायकल स्पर्धा'), row(8, 'Traffic Branch', { file: 'https://evil.example/x.pdf' }), row(6, 'Press Note', { title_mr: 'पुणे ग्रॅंड टूर' }), { id: 1 }]);
  assert.deepEqual(got.map((n) => [n.url.match(/\d+/)[0], n.race]), [['7', true], ['6', true], ['9', false]]);
  assert.equal(got[0].date, '2026-12-28');
});
test('live answer: a failed source is reported, never read as "no notices"', async () => {
  const ok = (body) => new Response(JSON.stringify(body)), now = new Date('2026-12-30T10:00:00Z');
  const down = await (await grandTourNews(async (u) => { if (u.includes('page=1')) throw new Error('down'); return u.includes('punepolice') ? ok({ data: [row(9, 'Traffic Branch')] }) : new Response('', { status: 500 }); }, now)).json();
  assert.equal(down.police, false); assert.equal(down.organisers, false); assert.equal(down.notices.length, 1);
  const res = await grandTourNews(async (u) => ok(u.includes('punepolice') ? { data: [] } : [{ slug: 'schedule', link: 'https://evil.example/', modified_gmt: '2026-12-28T09:47:22' }, { slug: 'other', modified_gmt: 'x' }]), now), up = await res.json();
  assert.equal(up.police, true); assert.deepEqual(up.pages, [{ slug: 'schedule', url: 'https://punegrandtour.in/schedule/', changed: '2026-12-28T09:47:22Z' }]);
  assert.match(res.headers.get('cache-control'), /max-age=600/);
});
test('area finder: spellings, whole words, start and finish', () => {
  assert.deepEqual(stagesFor(tour.stages, 'Hinjawadi').map((h) => h.stage.n), [5]);
  assert.deepEqual(stagesFor(tour.stages, 'camp').map((h) => h.stage.n), [1]);
  assert.deepEqual(stagesFor(tour.stages, 'Bhosari').map((h) => h.stage.n), [4, 6]);
  assert.deepEqual(stagesFor(tour.stages, 'Lonavala').map((h) => h.stage.n), [4, 5]);
  assert.deepEqual([stagesFor(tour.stages, 'Hadapsar').length, stagesFor(tour.stages, 'a').length], [0, 0]);
});
test('no time is shown until one is published, then it shows everywhere', () => {
  assert.equal(tour.stages.length, 6);
  assert.deepEqual(rideTime(134), ['3 h 20 min', '3 h 45 min']);
  if (tour.stages.every((s) => !s.start_time)) { assert.equal(html.match(/time not announced yet/g).length, 6); assert.doesNotMatch(html, /1:30 pm|12:30 pm/); }
  const set = gtMain({ ...tour, stages: tour.stages.map((s) => ({ ...s, start_time: '12:30' })) });
  assert.equal(set.match(/<\/strong> 12:30 pm/g).length, 6); assert.doesNotMatch(set, /not announced yet/);
  for (const u of ['https://punegrandtour.in/', 'https://punepolice.gov.in/police-corner/press-release', 'https://pune-grand-tour-cycling.vercel.app/']) assert.ok(html.includes(`href="${u}"`), u);
});
