import { grandTourNews } from '../_lib/grand-tour.js';
// Everyone shares one copy for ten minutes, so the police and organiser sites get only a few requests an hour from us.
export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default, key = new URL('/api/grand-tour', request.url).href;
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await grandTourNews();
  waitUntil(cache.put(key, res.clone()));
  return res;
}
