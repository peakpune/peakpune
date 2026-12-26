// /api/cal (create), /api/cal/<id> (read), /api/cal/<id>/rsvp, /host, /report, /image, /ics. Logic lives in functions/_lib/cal-api.js.
import { json } from '../../_lib/api.js';
import { createMeetup, getMeetup, rsvp, hostAction, reportMeetup, meetupImage, meetupIcs } from '../../_lib/cal-api.js';
const POST = { rsvp, host: hostAction, report: reportMeetup };
export function onRequest({ request, env, params }) {
  const [id, sub = '', ...rest] = params.path || [];
  if (rest.length) return json({ error: 'not found' }, 404);
  if (request.method === 'POST') return !id ? createMeetup(request, env) : POST[sub] ? POST[sub](request, env, id) : json({ error: 'not found' }, 404);
  if (request.method === 'GET' && id) return sub === 'image' ? meetupImage(request, env, id) : sub === 'ics' ? meetupIcs(request, env, id) : !sub ? getMeetup(request, env, id) : json({ error: 'not found' }, 404);
  return json({ error: 'method not allowed' }, 405);
}
