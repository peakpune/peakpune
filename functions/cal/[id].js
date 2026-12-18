// A meetup's own page: the built /cal/ page with the meetup filled in on the server, so link previews show it.
import { meetupPage } from '../_lib/cal-api.js';
export const onRequestGet = ({ request, env, params }) => meetupPage(request, env, params.id);
