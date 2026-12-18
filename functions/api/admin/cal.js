import { adminMeetups, adminDecideMeetup } from '../../_lib/cal-api.js';
export const onRequestGet = ({ request, env }) => adminMeetups(request, env, new Date());
export const onRequestPost = ({ request, env }) => adminDecideMeetup(request, env, new Date());
