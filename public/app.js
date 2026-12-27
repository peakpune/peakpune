// Progressive enhancement only: every page is complete static HTML without this file.
const $ = (s) => document.querySelector(s);

// Old hash links (#/events) now have real URLs.
const base = new URL('.', import.meta.url).pathname;
const legacy = { events: 'events/', meetups: 'meetups/', moments: 'moments/', 'powered-by': 'powered-by/' }[location.hash.replace(/^#\/?/, '')];
if (legacy && location.pathname === base) location.replace(base + legacy);

// Organiser event cards are static HTML: hide the ones whose day has passed.
document.querySelectorAll('.event-card[data-expires],.radar-card[data-expires]').forEach((c) => { const t = Date.parse(c.dataset.expires); if (Number.isFinite(t) && t < Date.now()) c.hidden = true; });
const radar = document.querySelector('.radar-cards');
if (radar) { const e = document.querySelector('.radar-empty'); if (e) e.hidden = !!radar.querySelector('.radar-card:not([hidden])'); }

// Freshness: a listing whose check date is older than its limit says so, in plain words.
document.querySelectorAll('.stale[data-checked]').forEach((el) => {
  const checked = Date.parse(`${el.dataset.checked}T00:00:00+05:30`);
  const limit = Number(el.dataset.maxAge);
  if (!Number.isFinite(checked) || !(limit > 0)) return;
  const days = Math.floor((Date.now() - checked) / 86400000);
  if (days <= limit) return;
  const when = new Date(checked).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  el.textContent = `This was last checked on ${when}, ${days} days ago. Details may have changed: confirm with the venue or organiser before you go.`;
  el.setAttribute('role', 'note');
  el.hidden = false;
});

// On small screens the main navigation scrolls sideways: bring the current page's link into view.
document.querySelector('.site-header nav a[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' });

// Close the More and Join menus when you tap elsewhere or press Escape.
document.addEventListener('click', (e) => { document.querySelectorAll('.site-header details[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.site-header details[open]').forEach((m) => { m.open = false; m.querySelector('summary').focus(); }); });

// Scroll-in motion: things below the first screen fade in and rise once. The styles sit in tokens.css and only apply when motion is welcome.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const seen = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach(({ target }, i) => {
      seen.unobserve(target);
      target.style.animationDelay = `${Math.min(i, 5) * 60}ms`; // neighbours that arrive together follow one another
      target.classList.replace('pre-rise', 'rise');
      target.addEventListener('animationend', (e) => { if (e.target === target) { target.classList.remove('rise'); target.style.animationDelay = ''; } });
    });
  });
  document.querySelectorAll('.grid>*,.tiles>*,.radar-cards>*,.steps>*,.faq-item,.section-head,.partners>*,.cal-group,.cal-updates li,.lk-list>*').forEach((el) => {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('pre-rise'); seen.observe(el); }
  });
}
