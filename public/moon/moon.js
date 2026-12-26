// The 3D Moon on /sky/. The phase comes from the same formulas as the home page strip; nothing is fetched from other sites.
import { moonIllumination, moonTimes, phaseName } from '../lib/astro.js';

const PUNE = [18.5204, 73.8567];
const DAY = 86_400_000;
/** Direction from the Moon to the Sun as seen from Earth with north up: x is right, z is towards the viewer. */
export const sunDirection = (phase) => [Math.sin(2 * Math.PI * phase), 0, -Math.cos(2 * Math.PI * phase)];
/** One line of text for a moment: date, phase, lit share, and approximate rise and set in Pune that day. */
export function describe(date) {
  const ist = (options) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options });
  const { fraction, phase } = moonIllumination(date);
  const midnight = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date)}T00:00:00+05:30`);
  const { rise, set } = moonTimes(midnight, ...PUNE);
  const at = (t) => ist({ hour: 'numeric', minute: '2-digit' }).format(t);
  const times = [[rise, 'rises'], [set, 'sets']].filter(([t]) => t).sort(([a], [b]) => a - b).map(([t, verb]) => `${verb} about ${at(t)}`).join(', ');
  return `${ist({ weekday: 'short', day: 'numeric', month: 'short' }).format(date)}: ${phaseName(phase).toLowerCase()}, ${Math.round(fraction * 100)}% lit.${times ? ` In Pune it ${times}.` : ''}`;
}

const stage = globalThis.document?.getElementById('moon-stage');
if (stage) {
  const day = document.getElementById('moon-day'), turn = document.getElementById('moon-turn'), text = document.getElementById('moon-text');
  const now = Date.now();
  const date = () => new Date(now + Number(day.value) * DAY);
  let draw = () => {};
  const update = () => { text.textContent = describe(date()); turn.setAttribute('aria-valuetext', `${turn.value} degrees`); day.setAttribute('aria-valuetext', text.textContent); draw(); };
  day.addEventListener('input', update);
  turn.addEventListener('input', update);
  update();

  const start = async () => {
    try {
      const T = await import('./three.js');
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      const loader = new T.TextureLoader();
      const [map, bumpMap] = await Promise.all(['color', 'height'].map((n) => loader.loadAsync(`/moon/${n}.jpg`)));
      map.colorSpace = T.SRGBColorSpace;
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 0.1, 20), view = new T.Group();
      const moon = new T.Mesh(new T.SphereGeometry(1, 96, 64), new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 4, roughness: 1 }));
      moon.rotation.y = -Math.PI / 2; // puts the near side, longitude 0, in front
      const sun = new T.DirectionalLight(0xffffff, 4);
      view.add(moon, sun, sun.target);
      scene.add(view, new T.AmbientLight(0xffffff, 0.04));
      camera.position.z = 6.4;
      renderer.domElement.setAttribute('aria-hidden', 'true');
      stage.replaceChildren(renderer.domElement);
      draw = () => {
        sun.position.set(...sunDirection(moonIllumination(date()).phase));
        view.rotation.y = (Number(turn.value) * Math.PI) / 180;
        renderer.render(scene, camera);
      };
      new ResizeObserver(() => {
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(stage.clientWidth, stage.clientHeight);
        camera.aspect = stage.clientWidth / stage.clientHeight;
        camera.updateProjectionMatrix();
        draw();
      }).observe(stage);
      let from = null;
      stage.addEventListener('pointerdown', (e) => { from = { x: e.clientX, value: Number(turn.value) }; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener('pointermove', (e) => { if (from) { turn.value = ((from.value + (e.clientX - from.x) / 2 + 540) % 360 + 360) % 360 - 180; update(); } });
      for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, () => { from = null; });
    } catch { // no WebGL, or a file did not load: the text and the day slider still work
      stage.hidden = true;
      turn.closest('label').hidden = true;
    }
  };
  new IntersectionObserver((entries, watcher) => { if (entries.some((e) => e.isIntersecting)) { watcher.disconnect(); start(); } }, { rootMargin: '300px' }).observe(stage);
}
