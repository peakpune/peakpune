// The 3D plates on /groups/ and /links/. Every card on the page becomes a small number plate circling the Peak Pune plate.
// Names, colours and links are read from the cards, so the list below stays the only copy.

/** The nearest plate under a point. `boxes` are screen boxes: centre x, y, half width, half height, depth. */
export function hit(boxes, x, y) {
  return boxes.filter((b) => Math.abs(x - b.x) <= b.w && Math.abs(y - b.y) <= b.h).sort((a, b) => a.depth - b.depth)[0] ?? null;
}
/** Words packed into lines no longer than `max` characters; a single long word keeps its own line. */
export function wrap(text, max) {
  return text.split(/\s+/).filter(Boolean).reduce((lines, word) => {
    const last = lines.at(-1);
    if (last && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word);
    return lines;
  }, []);
}

const stage = globalThis.document?.querySelector('.lk .mark-wrap');
const cards = stage ? [...document.querySelectorAll('.lk-btn')] : [];
if (cards.length) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = async () => {
    try {
      const [T] = await Promise.all([import('./moon/three.js?v=2'), document.fonts.ready]);
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.1, 40), loader = new T.TextureLoader();
      camera.position.set(0, 3.1, 8.4);
      camera.lookAt(0, 0, 0);
      scene.add(new T.AmbientLight(0xffffff, Math.PI)); // flat light: plates keep the exact card colours

      const flat = new T.BufferGeometry();
      flat.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
      flat.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
      flat.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
      flat.setIndex([0, 1, 2, 0, 2, 3]);
      // A plate is its picture with dark copies stacked behind it, which gives the rounded shape a thickness.
      const plate = async (url, w, h) => {
        const map = await loader.loadAsync(url), group = new T.Group();
        map.colorSpace = T.SRGBColorSpace;
        const look = { map, transparent: true, alphaTest: 0.1, roughness: 1 };
        const face = new T.MeshStandardMaterial(look), side = new T.MeshStandardMaterial({ ...look, color: 0x1c1410 });
        for (let i = 5; i >= 0; i--) { const m = new T.Mesh(flat, i ? side : face); m.position.z = -0.022 * i; m.scale.set(w, h, 1); group.add(m); }
        scene.add(group);
        return group;
      };
      const picture = (card) => {
        const c = Object.assign(document.createElement('canvas'), { width: 384, height: 224 }), g = c.getContext('2d');
        const name = card.querySelector('b'), css = getComputedStyle(card), type = getComputedStyle(name);
        g.beginPath(); g.roundRect(8, 8, 368, 208, 36);
        g.fillStyle = css.backgroundColor; g.fill(); g.lineWidth = 12; g.strokeStyle = '#1C1410'; g.stroke();
        g.fillStyle = css.color; g.textAlign = 'center'; g.textBaseline = 'middle';
        const lines = wrap(name.textContent.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ''), 13);
        let size = 60;
        do { g.font = `${type.fontWeight} ${size}px ${type.fontFamily}`; size -= 2; } while (size > 20 && (lines.length * size * 1.15 > 176 || lines.some((l) => g.measureText(l).width > 324)));
        lines.forEach((l, i) => g.fillText(l, 192, 114 + (i - (lines.length - 1) / 2) * size * 1.15));
        return c.toDataURL();
      };
      const svg = stage.querySelector('svg').cloneNode(true);
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 944); svg.setAttribute('height', 560);
      const [main, ...ring] = await Promise.all([
        plate(`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`, 2.3, 1.364),
        ...cards.map((card) => plate(picture(card), 1.14, 0.665)),
      ]);

      renderer.domElement.setAttribute('aria-hidden', 'true');
      stage.replaceChildren(renderer.domElement);
      let angle = 0, spin = 0.3, age = still ? 9 : 0, last = 0, frame = 0, seen = true, paused = still, drag = null;
      const place = (t) => {
        main.rotation.set(still ? 0 : Math.sin(t * 1.1) * 0.06 - 0.3, still ? 0 : Math.sin(t * 0.8) * 0.4, 0);
        ring.forEach((p, i) => {
          const a = angle + (i / ring.length) * Math.PI * 2, grow = Math.min(1, Math.max(0, (age - i * 0.07) / 0.7)), out = 1 - (1 - grow) ** 3;
          p.position.set(Math.sin(a) * 2.35 * out, still ? 0 : Math.sin(t * 1.4 + i * 1.7) * 0.06, Math.cos(a) * 2.35 * out);
          p.scale.setScalar(Math.max(out, 0.001));
          p.rotation.set(-0.3, Math.sin(a) * 0.45, 0);
        });
        renderer.render(scene, camera);
      };
      const tick = (now) => {
        frame = 0;
        const dt = Math.min((now - (last || now)) / 1000, 0.05);
        last = now; age += dt;
        if (!drag) { angle += spin * dt; spin += (0.3 - spin) * Math.min(1, dt * 1.5); } // a flick slows back to the idle speed
        place(age);
        run();
      };
      const run = () => { if (!paused && seen && !frame) frame = requestAnimationFrame(tick); };
      const stop = () => { cancelAnimationFrame(frame); frame = 0; last = 0; };
      new ResizeObserver(() => {
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(stage.clientWidth, stage.clientHeight);
        camera.aspect = stage.clientWidth / stage.clientHeight;
        camera.fov = (2 * Math.atan(0.36 / camera.aspect) * 180) / Math.PI; // the whole ring always fits the width
        camera.updateProjectionMatrix();
        place(age);
      }).observe(stage);
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(); else stop(); }).observe(stage);

      if (!still) {
        const button = Object.assign(document.createElement('button'), { type: 'button', className: 'chip ring-pause', textContent: 'Pause' });
        button.addEventListener('click', () => { paused = !paused; button.textContent = paused ? 'Play' : 'Pause'; if (paused) stop(); else run(); });
        stage.after(button);
      }

      const under = (e) => {
        const r = stage.getBoundingClientRect(), tall = Math.tan((camera.fov * Math.PI) / 360);
        const boxes = ring.map((p, i) => {
          const depth = -p.position.clone().applyMatrix4(camera.matrixWorldInverse).z, at = p.position.clone().project(camera);
          return { i, depth, x: at.x, y: at.y, w: 0.57 / (depth * tall * camera.aspect), h: 0.333 / (depth * tall) };
        });
        return hit(boxes, ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      };
      stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, from: e.clientX, at: e.timeStamp }; spin = 0; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener('pointermove', (e) => {
        if (!drag) { stage.style.cursor = under(e) ? 'pointer' : 'grab'; return; }
        const turn = (e.clientX - drag.x) * 0.009;
        angle += turn;
        spin = Math.max(-5, Math.min(5, turn / Math.max(0.008, (e.timeStamp - drag.at) / 1000)));
        drag.x = e.clientX; drag.at = e.timeStamp;
        if (paused) place(age);
      });
      stage.addEventListener('pointercancel', () => { drag = null; });
      stage.addEventListener('pointerup', (e) => {
        const tapped = drag && Math.abs(e.clientX - drag.from) < 6 && under(e);
        drag = null;
        if (!tapped) return;
        const card = cards[tapped.i]; // go to the card, so nobody joins a group by a stray tap
        card.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
        card.focus({ preventScroll: true });
        if (!still) card.animate([{ rotate: '0deg' }, { rotate: '-2deg' }, { rotate: '2deg' }, { rotate: '0deg' }], { duration: 260, iterations: 2, delay: 350 });
      });
    } catch { stage.classList.add('flat'); } // no WebGL, or the file did not load: the flat plate and the list still work
  };
  start();
}
