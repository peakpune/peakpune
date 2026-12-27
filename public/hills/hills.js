// The 3D map of forts and hills on /outdoors/3d-map/. The page's plain list carries the same places without it.
export const COLS = 342, ROWS = 720, CELL = 1 / 360, NORTH = 20, WEST = 73.15;
export const EXAGGERATION = 2.5;
const KM_LAT = 110.7, KM_LON = 105.3, MID = [19, 73.625]; // km per degree at 19 N, and the middle of the map
/** Map position in km: x runs east, z runs south. */
export const toXZ = (lat, lon) => [(lon - MID[1]) * KM_LON, (MID[0] - lat) * KM_LAT];
/** Ground height in metres in the cell that holds a point. */
export const heightAt = (cells, lat, lon) => cells[Math.floor((NORTH - lat) / CELL) * COLS + Math.floor((lon - WEST) / CELL)] & 0x7fff;
export const BANDS = [[200, '#8FA876'], [500, '#C9D6B5'], [700, '#EFE3C8'], [900, '#E3C590'], [1200, '#C98F5E'], [Infinity, '#9A4A30']];
export const WATER = '#5F9BAA';
/** Boxes that can be shown without overlapping, keeping earlier ones first. */
export function withoutOverlap(boxes) {
  const kept = [];
  for (const b of boxes) if (!kept.some((k) => b.left < k.right && b.right > k.left && b.top < k.bottom && b.bottom > k.top)) kept.push(b);
  return kept;
}
/** Heights from the downloaded file, whether or not something on the way already unpacked it. */
export async function readTerrain(buffer) {
  const size = COLS * ROWS * 2;
  const raw = buffer.byteLength === size ? buffer : await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (raw.byteLength !== size) throw new Error('terrain file has the wrong size');
  return new Uint16Array(raw);
}

function terrain(T, cells) {
  const position = new Float32Array(COLS * ROWS * 3), color = new Uint8Array(COLS * ROWS * 3), index = new Uint32Array((COLS - 1) * (ROWS - 1) * 6);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  // three.js works in linear light, so the brand colours are converted once here
  const linear = (hex) => rgb(hex).map((v) => Math.round(255 * (v / 255) ** 2.2));
  const bands = BANDS.map(([top, hex]) => [top, linear(hex)]), water = linear(WATER);
  let k = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c, h = cells[i] & 0x7fff, edge = r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1;
    const [x, z] = toXZ(NORTH - (r + 0.5) * CELL, WEST + (c + 0.5) * CELL);
    position.set([x, edge ? -1 : (h / 1000) * EXAGGERATION, z], i * 3);
    color.set(cells[i] >> 15 ? water : bands.find(([top]) => h < top)[1], i * 3);
    if (r < ROWS - 1 && c < COLS - 1) { index.set([i, i + COLS, i + 1, i + 1, i + COLS, i + COLS + 1], k); k += 6; }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(position, 3));
  g.setAttribute('color', new T.BufferAttribute(color, 3, true));
  g.setIndex(new T.BufferAttribute(index, 1));
  g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
}

const stage = globalThis.document?.getElementById('hills-stage');
if (stage) {
  const places = JSON.parse(document.getElementById('hills-data').textContent);
  const go = document.getElementById('hills-go'), info = document.getElementById('hills-info'), status = document.getElementById('hills-status');
  const start = async () => {
    try {
      const [T, buffer] = await Promise.all([import('../moon/three.js?v=2'), fetch('/hills/terrain.bin.gz').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })]);
      const cells = await readTerrain(buffer);
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      const canvas = renderer.domElement;
      canvas.setAttribute('aria-hidden', 'true');
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, 0.5, 900);
      const sun = new T.DirectionalLight(0xffffff, 3.2);
      sun.position.set(-1, 1.1, -0.9); // light from the north-west, as on printed relief maps
      scene.add(terrain(T, cells), sun, new T.AmbientLight(0xffffff, 0.9));

      const labels = document.createElement('div');
      labels.className = 'hills-labels';
      labels.setAttribute('aria-hidden', 'true'); // the "Go to" list does the same job for keyboards and screen readers
      for (const p of places) {
        const [x, z] = toXZ(p.lat, p.lon);
        p.at = new T.Vector3(x, (heightAt(cells, p.lat, p.lon) / 1000) * EXAGGERATION, z);
        p.el = document.createElement(p.slug ? 'button' : 'span');
        p.el.textContent = p.name;
        if (p.slug) { p.el.type = 'button'; p.el.tabIndex = -1; p.el.addEventListener('click', () => select(p.slug)); }
        labels.append(p.el);
      }
      stage.replaceChildren(canvas, labels);

      const controls = new T.OrbitControls(camera, canvas);
      Object.assign(controls, { minDistance: 8, maxDistance: 330, maxPolarAngle: 1.4, screenSpacePanning: false });
      canvas.style.touchAction = 'pan-y'; // a thumb moving up or down still scrolls the page
      canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true }); // so does the mouse wheel
      let selected = '', queued = false, flight = 0;
      const draw = () => {
        queued = false;
        renderer.render(scene, camera);
        const w = stage.clientWidth, h = stage.clientHeight, boxes = [];
        for (const p of places) {
          const v = p.at.clone().project(camera), x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
          p.width ||= p.el.offsetWidth;
          p.el.classList.toggle('on', p.slug === selected && !!p.slug);
          p.el.style.transform = `translate(${x - p.width / 2}px,${y - 34}px)`;
          const box = { p, left: x - p.width / 2, right: x + p.width / 2, top: y - 36, bottom: y };
          if (v.z < 1 && box.left > 0 && box.right < w && box.top > 0 && y < h) boxes.push(box);
        }
        const kept = new Set(withoutOverlap(boxes.sort((a, b) => (b.p.slug === selected) - (a.p.slug === selected))).map((b) => b.p));
        for (const p of places) p.el.style.visibility = kept.has(p) ? 'visible' : 'hidden';
      };
      const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
      controls.addEventListener('change', redraw);
      controls.addEventListener('start', () => cancelAnimationFrame(flight));

      /** Move the camera so it looks at `target` from `offset` away. */
      const fly = (target, offset) => {
        cancelAnimationFrame(flight);
        const a = controls.target.clone(), b = camera.position.clone(), end = target.clone().add(offset), t0 = performance.now();
        const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100;
        const step = (now) => {
          const t = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, k = t * t * (3 - 2 * t);
          controls.target.lerpVectors(a, target, k);
          camera.position.lerpVectors(b, end, k);
          controls.update();
          redraw();
          if (t < 1) flight = requestAnimationFrame(step);
        };
        step(t0);
      };
      const home = () => { // the forts closest to Pune, from the south; further back on a narrow screen
        const narrow = stage.clientWidth < 600, [x, z] = toXZ(18.55, narrow ? 73.7 : 73.6);
        fly(new T.Vector3(x, 1, z), new T.Vector3(0, 62, 78).multiplyScalar(narrow ? 1.45 : 1));
      };
      const select = (slug) => {
        const p = places.find((q) => q.slug === slug);
        selected = p ? slug : '';
        go.value = selected;
        info.replaceChildren();
        if (!p) return home();
        info.append(Object.assign(document.createElement('strong'), { textContent: p.name }), ` ${p.info} `);
        if (p.href) info.append(Object.assign(document.createElement('a'), { href: p.href, textContent: p.link, ...(p.href.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' }) }));
        fly(p.at, new T.Vector3(3, 9, 15).multiplyScalar(p.city ? 0.5 : 1));
      };
      const move = { in: 0.7, out: 1.4, left: -Math.PI / 8, right: Math.PI / 8 };
      for (const b of document.querySelectorAll('[data-move]')) b.addEventListener('click', () => {
        const by = move[b.dataset.move], offset = camera.position.clone().sub(controls.target);
        if (b.dataset.move === 'in' || b.dataset.move === 'out') offset.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * by)));
        else offset.applyAxisAngle(new T.Vector3(0, 1, 0), by);
        fly(controls.target, offset);
      });
      go.addEventListener('change', () => select(go.value));
      const fromHash = () => places.some((p) => p.slug && `#${p.slug}` === location.hash) && select(location.hash.slice(1));
      addEventListener('hashchange', () => { if (fromHash()) stage.scrollIntoView({ block: 'center' }); });
      for (const a of document.querySelectorAll('[data-fly]')) a.addEventListener('click', () => { if (location.hash === a.hash) { select(a.dataset.fly); stage.scrollIntoView({ block: 'center' }); } });

      new ResizeObserver(() => {
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(stage.clientWidth, stage.clientHeight);
        camera.aspect = stage.clientWidth / stage.clientHeight;
        camera.updateProjectionMatrix();
        redraw();
      }).observe(stage);
      home();
      document.getElementById('hills-tools').hidden = false;
      status.textContent = 'Drag to turn, pinch or use the buttons to zoom. Tap a name to fly there.';
      if (places.some((p) => p.slug && `#${p.slug}` === location.hash)) { fromHash(); stage.scrollIntoView({ block: 'center' }); }
    } catch (error) { // no WebGL, or a file did not load
      console.warn('3D map:', error);
      stage.hidden = true;
      status.textContent = 'The 3D map did not load on this device. Every place is listed below.';
    }
  };
  new IntersectionObserver((entries, watcher) => { if (entries.some((e) => e.isIntersecting)) { watcher.disconnect(); start(); } }, { rootMargin: '300px' }).observe(stage);
}
