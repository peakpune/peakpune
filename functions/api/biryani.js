import { getRsvps, addRsvp, removeRsvp } from '../_lib/biryani.js';
export const onRequestGet = ({ request, env }) => getRsvps(request, env);
export const onRequestPost = ({ request, env }) => addRsvp(request, env);
export const onRequestDelete = ({ request, env }) => removeRsvp(request, env);
