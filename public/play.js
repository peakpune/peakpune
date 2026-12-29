// /one-day-in-pune/ (the day machine) and /food-check/ (shape of an FSSAI number). Both pages still list everything without it.

/** What a typed FSSAI number looks like. Shape only: nothing here can say if a licence is real or active. */
export function readNumber(text) {
  const n = text.replace(/[\s-]/g, '');
  if (!n) return '';
  if (/\D/.test(n)) return 'An FSSAI number has digits only.';
  if (n.length !== 14) return `That is ${n.length} ${n.length === 1 ? 'digit' : 'digits'}. An FSSAI number has 14.`;
  if (n[0] === '1') return 'This has the shape of a licence number. Now look it up to see the name and status.';
  if (n[0] === '2') return 'This has the shape of a registration number, used by small food businesses. Now look it up to see the name and status.';
  return 'FSSAI numbers normally start with 1 or 2. Check that you copied it correctly.';
}

const number = globalThis.document?.getElementById('food-number');
if (number) {
  const show = () => { document.getElementById('food-answer').textContent = readNumber(number.value); };
  number.addEventListener('input', show);
  document.getElementById('food-form').addEventListener('submit', (e) => { e.preventDefault(); show(); });
}

/** Straight-line kilometres between two places. */
export function km(a, b) {
  const rad = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const SLOTS = [['Breakfast', ['cafe']], ['Morning', ['heritage', 'museum', 'temple']], ['Lunch', ['restaurant']], ['Afternoon', ['bookstore', 'gallery', 'cultural-centre', 'archive', 'park', 'market', 'planetarium']], ['Treat', ['sweets']], ['Evening', ['theatre', 'cinema', 'bar', 'restaurant']]];
const name = (p) => p.name.toLowerCase().slice(0, 9);
/** One place for a slot: near `from` (or, for the first pick, in a busy area), with praised and checked places more likely. Never a place, or a branch, already in the day. */
export function choose(places, slot, from, used, rand = Math.random) {
  const fits = places.filter((p) => SLOTS[slot][1].includes(p.type) && !used.some((u) => u && name(u) === name(p)));
  const close = from ? fits.filter((p) => km(from, p) < 4) : fits, open = close.length ? close : fits;
  const weight = (p) => (p.why ? 5 : p.checked ? 3 : 1) * (from ? (0.7 + km(from, p)) ** -3 : places.filter((q) => km(p, q) < 2).length);
  let left = rand() * open.reduce((sum, p) => sum + weight(p), 0);
  return open.find((p) => (left -= weight(p)) <= 0) ?? open.at(-1);
}
/** A full day, kept close to `centre`, or to its own morning sight when no area is asked for. */
export function rollDay(places, centre = null, rand = Math.random) {
  const day = [];
  day[1] = choose(places, 1, centre, day, rand);
  for (const slot of [0, 2, 3, 4, 5]) day[slot] = choose(places, slot, centre ?? day[1], day, rand);
  return day;
}

const data = globalThis.document?.getElementById('day-data');
if (data) {
  const { places, types, art } = JSON.parse(data.textContent), $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = $('day-stage'), ticket = $('day-ticket'), area = $('day-area');
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const link = (href, text, className) => el('a', { href, textContent: text, className, ...(href.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' }) });
  const about = (p) => [types[p.type], p.area].filter(Boolean).join(' · ');
  const centre = () => { if (!area.value) return null; const [lat, lon] = area.value.split(',').map(Number); return { lat, lon }; };
  let day = [], busy = false;
  let spin = async () => {}; // the 3D machine replaces this when it loads

  const print = () => {
    const total = day.slice(1).reduce((sum, p, i) => sum + km(day[i], p), 0);
    const items = day.map((p, i) => {
      const again = el('button', { className: 'chip', type: 'button', textContent: 'Re-spin' });
      again.setAttribute('aria-label', `Re-spin ${SLOTS[i][0].toLowerCase()}: ${p.name}`);
      again.addEventListener('click', () => respin(i, true));
      return el('li', {}, el('span', { innerHTML: art[p.type] }).firstChild, el('div', {}, el('span', { className: 'eyebrow', textContent: SLOTS[i][0] }), el('strong', {}, link(p.url, p.name, '')), el('span', { className: 'note', textContent: about(p) }), ...(p.why ? [el('br'), link(p.source, '★ Highly rated: who says so', 'note')] : [])), again);
    }); // the drawings are our own SVG from the build, never user text
    const share = el('button', { className: 'chip', type: 'button', textContent: 'Share this day' });
    share.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}#day=${day.map((p) => p.id).join(',')}`;
      try {
        if (navigator.share) await navigator.share({ title: 'My day in Pune', url });
        else { await navigator.clipboard.writeText(url); share.textContent = 'Link copied'; }
      } catch { /* closed the share sheet, or the browser said no */ }
    });
    ticket.replaceChildren(el('h2', { textContent: 'Your Pune day' }), el('p', { textContent: `Six stops, about ${total.toFixed(1)} km in straight lines.` }), el('ol', {}, ...items), el('p', { className: 'actions' }, link(`https://www.google.com/maps/dir/${day.map((p) => `${p.lat},${p.lon}`).join('/')}`, 'Directions in Google Maps', 'primary'), ' ', share));
    ticket.hidden = false;
    ticket.classList.remove('print'); void ticket.offsetWidth; ticket.classList.add('print');
  };
  const run = async (reels) => { busy = true; await spin(reels); busy = false; print(); };
  const pull = async () => { if (!busy) { day = rollDay(places, centre()); history.replaceState(null, '', `#day=${day.map((p) => p.id).join(',')}`); await run([0, 1, 2, 3, 4, 5]); } };
  const respin = async (i, focus) => {
    if (busy) return;
    day[i] = choose(places, i, centre() ?? day[i === 1 ? 0 : 1], day); history.replaceState(null, '', `#day=${day.map((p) => p.id).join(',')}`);
    await run([i]);
    if (focus) ticket.querySelectorAll('li button')[i].focus();
  };
  $('day-form').addEventListener('submit', (e) => { e.preventDefault(); pull(); });
  $('day-form').hidden = stage.hidden = false;

  const machine = async () => {
    const [T] = await Promise.all([import('./moon/three.js?v=2'), document.fonts.load('800 40px Fraunces'), document.fonts.load('700 40px Inter')]);
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true }), canvas = renderer.domElement, loader = new T.TextureLoader();
    canvas.setAttribute('aria-hidden', 'true'); // the button and the ticket do the same job
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 60), body = new T.Group(), sun = new T.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-2, 5, 6); scene.add(body, sun, new T.AmbientLight(0xffffff, 1.7));
    const colour = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 });
    const mesh = (pos, uv, index, material) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
      g.setIndex(index); g.computeVertexNormals();
      return new T.Mesh(g, material);
    };
    const box = (w, h, d, material, x, y, z, parent = body) => {
      const pos = [], uv = [], index = [];
      for (const [ax, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
        const n = pos.length / 3, u = (ax + 1) % 3, v = (ax + 2) % 3, half = [w / 2, h / 2, d / 2];
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = []; c[ax] = sign * half[ax]; c[u] = a * half[u]; c[v] = b * half[v]; pos.push(...c); uv.push(0, 0); }
        index.push(...(sign > 0 ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2]));
      }
      const m = mesh(pos, uv, index, material); m.position.set(x, y, z); parent.add(m); return m;
    };
    // A drawn sign: a canvas that is also a texture. `paint` can be called again at any time.
    const blank = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).toDataURL();
    const sign = async (w, h) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), map = await loader.loadAsync(blank);
      map.image = c; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
      return { g: c.getContext('2d'), map, material: new T.MeshStandardMaterial({ map, roughness: 0.9 }) };
    };
    const icons = Object.fromEntries(await Promise.all(Object.entries(art).map(async ([t, svg]) => { const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('width="64" height="64"', 'width="128" height="128"'))}`; await i.decode(); return [t, i]; })));

    // Six reels, one above the other. Each is an eight-sided drum with a place painted on every side.
    const W = 6.4, H = 0.92, SIDES = 8, R = H / 2 / Math.tan(Math.PI / SIDES), GAP = 0.13, TW = 1024, TH = 148;
    const rowY = (i) => (2.5 - i) * (H + GAP) - 0.35;
    const write = (side, slot, p) => {
      const { g, map } = side;
      g.fillStyle = '#F6EFE2'; g.fillRect(0, 0, TW, TH); g.fillStyle = '#E8A317'; g.fillRect(0, 0, 232, TH); g.fillStyle = '#1C1410'; g.fillRect(232, 0, 6, TH); g.fillRect(0, 0, TW, 4); g.fillRect(0, TH - 4, TW, 4);
      g.textBaseline = 'middle'; g.font = '700 36px Inter, sans-serif'; g.textAlign = 'center'; g.fillText(SLOTS[slot][0], 116, TH / 2);
      g.drawImage(icons[p.type], 254, 24, 100, 100);
      g.textAlign = 'left'; let size = 56;
      do { g.font = `800 ${size}px Fraunces, Georgia, serif`; size -= 2; } while (size > 30 && g.measureText(p.name).width > 560);
      g.fillText(p.name, 374, 56, 630); g.font = '600 32px Inter, sans-serif'; g.fillStyle = '#50453E'; g.fillText(about(p), 374, 112, 550);
      if (p.why) { g.font = '700 52px Inter, sans-serif'; g.fillStyle = '#B8381F'; g.fillText('★', 960, 54); }
      map.needsUpdate = true;
    };
    const any = (slot) => { const all = places.filter((p) => SLOTS[slot][1].includes(p.type)); return all[Math.floor(Math.random() * all.length)]; };
    const reels = await Promise.all(SLOTS.map(async (_, slot) => {
      const drum = new T.Group(), a = Math.PI / SIDES;
      const sides = await Promise.all([...Array(SIDES)].map(async (_x, k) => {
        const side = await sign(TW, TH), y = H / 2, turn = (v, z) => { const t = k * 2 * a; return [v * Math.cos(t) - z * Math.sin(t), v * Math.sin(t) + z * Math.cos(t)]; };
        const [y0, z0] = turn(-y, R), [y1, z1] = turn(y, R);
        drum.add(mesh([-W / 2, y0, z0, W / 2, y0, z0, W / 2, y1, z1, -W / 2, y1, z1], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3], side.material));
        write(side, slot, any(slot));
        return side;
      }));
      drum.position.set(0, rowY(slot), 0); body.add(drum);
      return { drum, sides, at: 0 };
    }));

    // The cabinet, the name plate, the bulbs and the lever.
    const brick = colour(0xb8381f), ink = colour(0x1c1410), haldi = colour(0xe8a317), top = rowY(0) + H / 2, low = rowY(5) - H / 2, mid = (top + low) / 2, tall = top - low;
    box(W + 0.9, tall + 0.6, 0.3, ink, 0, mid, -R - 0.3);
    for (const x of [-1, 1]) box(0.36, tall + 0.6, 2.5, brick, x * (W / 2 + 0.24), mid, 0);
    box(W + 0.84, 0.36, 2.5, brick, 0, low - 0.24, 0); box(W + 1.3, 0.34, 2.9, ink, 0, low - 0.58, 0); box(W + 0.84, 1.15, 2.5, brick, 0, top + 0.65, 0);
    for (let i = 0; i < 5; i++) box(W + 0.1, GAP * 0.9, 0.2, ink, 0, (rowY(i) + rowY(i + 1)) / 2, R - 0.02);
    const plate = await sign(1024, 160), pg = plate.g;
    pg.fillStyle = '#E8A317'; pg.fillRect(0, 0, 1024, 160); pg.lineWidth = 14; pg.strokeStyle = '#1C1410'; pg.strokeRect(7, 7, 1010, 146); pg.fillStyle = '#1C1410'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.font = '800 88px Fraunces, Georgia, serif'; pg.fillText('Pune Day Machine', 512, 86);
    const front = mesh([-2.6, -0.41, 0, 2.6, -0.41, 0, 2.6, 0.41, 0, -2.6, 0.41, 0], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3], plate.material); front.position.set(0, top + 0.65, 1.27); body.add(front);
    const lit = new T.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc93c, emissiveIntensity: 0.9 }), off = colour(0xf6efe2), ball = new T.SphereGeometry(0.11, 16, 12);
    const bulbs = [...Array(15)].map((_, i) => { const b = new T.Mesh(ball, i % 2 ? lit : off); b.position.set((i / 14 - 0.5) * (W + 0.5), top + 1.3, 1.05); body.add(b); return b; });
    const lever = new T.Group(); lever.position.set(W / 2 + 0.62, mid - 0.5, 0.3); body.add(lever);
    box(0.4, 0.7, 0.7, ink, W / 2 + 0.6, mid - 0.5, 0.3); box(0.16, 2.3, 0.16, haldi, 0.12, 1.15, 0, lever);
    const knob = new T.Mesh(new T.SphereGeometry(0.34, 24, 18), brick); knob.position.set(0.12, 2.45, 0); lever.add(knob);

    let lean = [0, 0], frame = 0;
    const draw = () => { frame = 0; body.rotation.set(0.05 + lean[1] * 0.08, -0.12 + lean[0] * 0.16, 0); renderer.render(scene, camera); };
    const redraw = () => { frame ||= requestAnimationFrame(draw); };
    const step = (2 * Math.PI) / SIDES;
    spin = (which) => {
      const jobs = which.map((i, n) => {
        const reel = reels[i], turns = still ? 0 : SIDES * (2 + n * 0.5), goal = reel.at + Math.round(turns) + 1;
        write(reel.sides[((goal % SIDES) + SIDES) % SIDES], i, day[i]);
        const job = { reel, i, from: reel.at, goal, ms: still ? 0 : 1100 + n * 380 }; reel.at = goal; return job;
      });
      const end = Math.max(...jobs.map((j) => j.ms));
      return new Promise((done) => {
        const t0 = performance.now(), finish = () => { bulbs.forEach((b, k) => { b.material = k % 2 ? lit : off; }); lever.rotation.x = 0; for (const j of jobs) j.reel.drum.rotation.x = j.goal * step; redraw(); done(); };
        if (still) return finish();
        const guard = setTimeout(finish, end + 1500); // a hidden tab gets no frames: still hand over the ticket
        const tick = (now) => {
          const t = Math.max(0, now - t0);
          for (const j of jobs) { const k = Math.min(1, t / j.ms), e = 1 + 2 * (k - 1) ** 3 + (k - 1) ** 2; j.reel.drum.rotation.x = (j.from + (j.goal - j.from) * e) * step; } // slows down, runs a touch past, settles
          lever.rotation.x = which.length > 1 ? Math.sin(Math.min(1, t / 750) * Math.PI) * 1.15 : 0;
          bulbs.forEach((b, k) => { b.material = (k + Math.floor(t / 110)) % 3 ? off : lit; });
          draw();
          if (t < end) requestAnimationFrame(tick); else { clearTimeout(guard); finish(); }
        };
        requestAnimationFrame(tick);
      });
    };
    new ResizeObserver(() => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(stage.clientWidth, stage.clientHeight);
      camera.aspect = stage.clientWidth / stage.clientHeight;
      camera.position.set(0.25, 0.35, Math.max(9.6, 9.1 / camera.aspect) / (2 * Math.tan(Math.PI / 12)) + 1); camera.lookAt(0.25, 0.1, 0); camera.updateProjectionMatrix(); redraw();
    }).observe(stage);
    if (!still) stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); lean = [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1]; if (!busy) redraw(); });
    canvas.addEventListener('click', (e) => { // a reel spins alone; the lever, or anywhere else, spins them all
      const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2;
      const at = (vx, vy) => new T.Vector3(vx, vy, R).applyMatrix4(body.matrixWorld).project(camera);
      const row = day.length && Math.abs(x - at(0, 0).x) < at(W / 2, 0).x - at(0, 0).x ? SLOTS.findIndex((_, i) => y < at(0, rowY(i) + H / 2).y && y > at(0, rowY(i) - H / 2).y) : -1;
      if (row >= 0) respin(row); else pull();
    });
    stage.replaceChildren(canvas);
  };
  const start = async () => {
    const ids = decodeURIComponent(location.hash).replace('#day=', '').split(','), shared = ids.map((id) => places.find((p) => p.id === id));
    day = shared.length === SLOTS.length && shared.every((p, i) => p && SLOTS[i][1].includes(p.type)) ? shared : rollDay(places);
    await machine().catch(() => { stage.hidden = true; }); // no WebGL: the button and the ticket still work
    await run([0, 1, 2, 3, 4, 5]);
  };
  start();
}
