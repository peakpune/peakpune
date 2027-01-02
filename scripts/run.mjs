// /run/: when to run, how far and which loop. Loops and races come from the site's own audited rows.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const RUN_PATH = '/run/';
export const RUN_TITLE = 'Running in Pune: best time, loops and pace planner | Peak Pune';
export const RUN_DESCRIPTION = 'The best hours to run in Pune today by heat, rain and air quality, a lap and pace planner for mapped city loops, upcoming races and free guides.';

const TOOLS = [['Routes with GPX', 'Every loop on a map, with a file for your watch.', '/routes/'], ['Race calendar', 'Races in and around Pune, with registration links.', '/races/'], ['Start running', 'A beginner guide written for Pune.', '/guides/beginner-running-pune/'], ['Weekly workouts', 'Build a free week of running and strength.', '/runnersworkout/'], ['Race fuel', 'Work out carbs and sodium, with Indian food.', '/runnersfuel/'], ['Join the club', 'Free, and every pace is welcome.', '/join/']];

/** One line for people searching for a 5 mile loop: the two mapped loops closest to it, with their real distances. */
export function fiveMileLine(loops) {
  const off = (r) => Math.abs(r.distance_km - 8.05);
  const near = [...loops].sort((a, b) => off(a) - off(b)).slice(0, 2);
  return `<p style="margin-bottom:var(--s3)">Want a 5 mile (8 km) loop? The closest are ${near.map((r) => `<a href="/outdoors/${r.id.replace(/^run-/, '')}/">${esc(r.name)}</a>, ${r.distance_km} km (${(r.distance_km / 1.609344).toFixed(1)} miles)`).join(', and ')}.</p>`;
}

/** `loopCards` and `raceCards` are ready-made cards from build.mjs; `loops` are the same loops as data. */
export function runMain({ loops, loopCards, raceCards }) {
  const pick = loops.find((r) => r.distance_km > 5) ?? loops[0];
  return `<style>
.run-hours{list-style:none;margin:var(--s6) 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:var(--s3)}
.run-hours li{display:grid;align-content:start;border:2px solid var(--ink);border-radius:var(--r-card);padding:var(--s3);background:var(--clay)}.run-hours .run-0{background:var(--sage)}.run-hours .run-1{background:var(--haldi)}
.run-hours small{font-size:14px;line-height:20px}
#run-pace{padding:0;border:0;accent-color:var(--brick)}
.run-track{position:relative;width:240px;height:120px;margin-top:var(--s6)}.run-track svg{display:block}
#run-dot{position:absolute;left:0;top:0;width:18px;height:18px;border:2px solid var(--ink);border-radius:50%;background:var(--brick);offset-path:path('M60 12H180A48 48 0 0 1 180 108H60A48 48 0 0 1 60 12');offset-rotate:0deg}
</style>
<section class="hero"><h1>Run Pune</h1><p class="lede">When to go, how far, and which loop. Peak Pune does not organise runs: PuneRunners Club does, and it is free to join.</p></section>
<nav class="chips" aria-label="On this page"><a class="chip" href="#when">Best time</a><a class="chip" href="#plan">Plan a run</a><a class="chip" href="#loops">Loops</a><a class="chip" href="#baddies">Baddies who run</a><a class="chip" href="#races">Races</a><a class="chip" href="#club">Guides and club</a></nav>
<section class="section" id="when"><div class="section-head"><h2>Best time to run in the next day</h2></div>
<p class="lede" id="run-best" role="status">The live forecast needs JavaScript. Early morning is usually the coolest time to run.</p><ul class="run-hours" id="run-hours"></ul>
<p class="note">Good: feels like 26°C or less, under 30% chance of rain, AQI 100 or less. Better to wait: over 32°C, 60% rain or more, or AQI over 150. Everything else is okay. This is a simple guide, not medical advice. Forecast for central Pune from <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0). AQI is the US scale.</p></section>
<section class="section" id="plan"><div class="section-head"><h2>Plan a run</h2></div>
<form class="plan-form" id="run-plan"><label><span>Loop</span><select id="run-loop">${loops.map((r) => `<option value="${r.distance_km}" data-name="${esc(r.name)}"${r === pick ? ' selected' : ''}>${esc(r.name)}, ${r.distance_km} km</option>`).join('')}</select></label>
<label><span>How far, about</span><select id="run-far">${[[3, '3 km'], [5, '5 km'], [10, '10 km'], [15, '15 km'], [21.1, 'Half marathon'], [42.2, 'Marathon']].map(([km, t]) => `<option value="${km}"${km === 10 ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
<label class="full"><span>Your pace: <output id="run-pace-text" for="run-pace">7:00 per km</output></span><input id="run-pace" type="range" min="210" max="720" step="5" value="420"></label></form>
<div class="run-track" aria-hidden="true"><svg width="240" height="120" viewBox="0 0 240 120" fill="none" stroke="var(--ink)" stroke-width="2"><path d="M60 12H180A48 48 0 0 1 180 108H60A48 48 0 0 1 60 12" stroke-dasharray="6 6"/></svg><i id="run-dot"></i></div>
<p class="lede" id="run-answer" aria-live="polite">The planner needs JavaScript. The loops and their distances are listed below.</p><p id="run-races"></p></section>
<section class="section" id="loops"><div class="section-head"><h2>Loops in the city</h2><p>Plotted by PuneRunners Club on OpenStreetMap data. Mapped, not run-tested: check footpaths, traffic and lighting yourself.</p></div>${fiveMileLine(loops)}<div class="grid">${loopCards}</div></section>
<section class="section" id="baddies"><div class="section-head"><h2>Baddies who run</h2><p>For the girls and women of Pune who run, or want to. Any pace, any outfit, walk breaks included.</p></div>
<div class="grid">
<article class="card"><div class="inner"><span class="eyebrow">Your crew</span><h3>Bring the group chat</h3><p>Pick a loop and a time, share one link, and see who is in.</p><p class="actions"><a class="chip" href="/cal/">Plan a girls' run</a></p></div></article>
<article class="card"><div class="inner"><span class="eyebrow">The club</span><h3>No comments on your body, clothes or pace</h3><p>That is a PuneRunners Club rule. So is no unsolicited DMs. People who break the rules are removed.</p><p class="actions"><a class="chip" href="https://punerunners.com/about/#standards">Read the club rules</a></p></div></article>
<article class="card"><div class="inner"><span class="eyebrow">First run</span><h3>Start with one short lap</h3><p>The Magarpatta circle lap is 1.31 km. Ask at the gate first: it is a private township.</p><p class="actions"><a class="chip" href="/outdoors/magarpatta-circle-road-lap/">See the lap</a></p></div></article>
<article class="card"><div class="inner"><span class="eyebrow">Your call</span><h3>Run it your way</h3><p>Hills in daylight only, and with company. Share your live location with a friend. If it feels off, leave. In an emergency, call <a href="tel:112">112</a>.</p></div></article>
</div><p class="note">Peak Pune cannot vouch for any group or route, and no listing is a safety promise. More plans: <a href="/baddies/">Peak Pune Baddies</a> and <a href="/women/">women in Pune</a>.</p></section>
<section class="section" id="races"><div class="section-head"><h2>Upcoming races</h2><p>Dates can change. Confirm on the race page before you pay.</p></div>${raceCards ? `<div class="radar-cards">${raceCards}</div>` : ''}<p class="actions"><a class="primary" href="https://punerunners.com/races/">Full race calendar on PuneRunners</a></p></section>
<section class="section" id="club"><div class="section-head"><h2>Free from PuneRunners Club</h2></div><div class="grid">${TOOLS.map(([h, p, path]) => `<a class="card" href="https://punerunners.com${path}"><div class="inner"><h3>${esc(h)}</h3><p>${esc(p)}</p></div></a>`).join('')}</div></section>`;
}
