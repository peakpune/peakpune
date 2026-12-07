// Today and This weekend: re-filter the page by the visitor's current date in India, so it stays right between daily rebuilds.
(() => {
  const root = document.querySelector('[data-day-view]');
  if (!root) return;
  const ist = new Date(Date.now() + 19800000);
  const day = (t) => t.toISOString().slice(0, 10);
  const today = day(ist);
  const dow = (ist.getUTCDay() + 6) % 7;
  const sat = day(new Date(ist.getTime() + (dow === 6 ? -1 : 5 - dow) * 86400000));
  const sun = day(new Date(Date.parse(sat) + 86400000));
  const [from, to] = root.dataset.dayView === 'today' ? [today, today] : [sat, sun];
  let shown = 0;
  root.querySelectorAll('[data-start]').forEach((c) => {
    const on = c.dataset.start <= to && c.dataset.end >= from;
    const expired = Date.parse(c.dataset.expires) < Date.now();
    c.hidden = !on || expired;
    if (!c.hidden) shown++;
  });
  const empty = document.getElementById('day-empty');
  if (empty) empty.hidden = shown > 0;
})();
