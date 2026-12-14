// The instant the site is built "as of". Event pages, the calendar files, the home page radar and the sitemap
// all depend on which events are still to come, so the build must not read the clock: the same commit has to
// produce the same pages on any day, or CI's "committed output matches a fresh build" check fails by itself
// the morning after an event ends.
//
// The date lives in data/build-date.json and only moves forward on purpose:
//   npm run events:refresh      sets it to now and rebuilds (the daily Refresh events workflow runs this)
//   BUILD_NOW=<ISO date> ...    overrides it for one run, without touching the file
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const FILE = join(process.cwd(), 'data/build-date.json');

export function buildNow() {
  const iso = process.env.BUILD_NOW || JSON.parse(readFileSync(FILE, 'utf8')).events_as_of;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error(`Build date is not a valid ISO date: ${iso}`);
  return t;
}

// node scripts/build-date.mjs --now
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv.includes('--now')) { console.log(new Date(buildNow()).toISOString()); process.exit(0); }
  const events_as_of = `${new Date().toISOString().slice(0, 19)}Z`;
  writeFileSync(FILE, `${JSON.stringify({ events_as_of }, null, 2)}\n`);
  console.log(`data/build-date.json: events_as_of ${events_as_of}`);
}
