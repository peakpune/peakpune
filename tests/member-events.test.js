import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {build} from '../scripts/build.mjs';

const dir = mkdtempSync(join(tmpdir(), 'pp-member-'));
build({outDir: dir});
const page = readFileSync(join(dir, 'events/index.html'), 'utf8');

test('the events page carries the member events band above the form', () => {
  assert.match(page, /id="member-events"/);
  assert.ok(page.includes('Members share their own plans too. Join one, or post yours.'));
  assert.ok(page.indexOf('id="member-events"') < page.indexOf('id="post-a-plan"'), 'band sits before the form');
  assert.match(page, /<div class="eyebrow">Member events<\/div>/);
});

test('the warning line above the cards says members plan these, not Peak Pune', () => {
  assert.ok(page.includes('These events are planned by members, not by Peak Pune. Meet in a public place and tell someone where you are going.'));
  assert.ok(page.indexOf('These events are planned by members') < page.indexOf('id="member-events-list"'), 'warning sits above the cards');
});

test('the form asks for the organiser fields in order, with no difficulty field', () => {
  const order = ['name="name"', 'name="whatsapp"', 'name="where"', 'name="meetingPoint"', 'name="date"', 'name="startTime"', 'name="maxPeople"', 'name="summary"', 'name="consent"'];
  let at = -1;
  for (const field of order) {
    const i = page.indexOf(field);
    assert.ok(i > at, `${field} is present and in order`);
    at = i;
  }
  assert.ok(!/difficulty/i.test(page), 'no difficulty field');
  assert.ok(page.includes('Your number is never shown on the site.'));
  assert.ok(page.includes('Once an admin approves it, people can message you to join.'));
  assert.ok(page.includes('This is my own event, not an official Peak Pune event, and I\u2019m responsible for it.') || page.includes("This is my own event, not an official Peak Pune event, and I'm responsible for it."));
  assert.ok(page.includes('Send for review'));
});

test('the old never-add-a-number line is gone and no sample cards ship', () => {
  assert.ok(!page.includes('Never add a phone number or email'), 'the number note replaces the old line');
  assert.ok(!page.includes('SAMPLE'), 'no sample cards on the live page');
  assert.match(page, /id="member-events-list"/);
  assert.ok(!/<article class="radar-card member-card"/.test(page), 'cards come from approved posts only');
});

test('the page loads the member events script', () => {
  assert.match(page, /<script type="module" src="\/community\.js\?v=member-events-1"><\/script>/);
});
