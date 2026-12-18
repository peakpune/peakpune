# Security

Do not post secrets, private reports, member data or exploit details in public issues.
Report a vulnerability privately from the repository's Security tab ("Report a vulnerability").

## Abuse protection
`src/abuse-guard.js` holds dormant helpers adapted from the Afterhours signup API and is not used by any page or script. The live plan form is protected by the checks in `functions/_lib/api.js` (below).

## The `functions/` backend (live)
The plan-posting backend under `functions/` serves `/api/plans`, `/api/going`, `/api/report`, `/api/cal/*` (meetups, below) and `/api/admin/*`, with a D1 schema in `migrations/0001_plans.sql`.

## What is stored
Plan title, date, time, area, optional venue, link and image, a status (pending, approved or rejected), and a salted hash of the IP address. Reports and "going" taps are stored as the plan plus that hash, so a repeat tap or report from the same IP address on the same plan is ignored. A shared IP address (a household, office or mobile network) can therefore count as one. Nothing is auto-published; approval is manual.

## Meetups (`/cal/`)
`/api/cal/*` and the meetup pages at `/cal/<id>` (schema in `migrations/0008_meetups.sql`; the API also creates the tables on first use).

- **No accounts.** The host and each person who answers get a random 128-bit secret, kept in their own browser and in a private link whose secret sits after `#`, so it never reaches the server in a URL. Only the SHA-256 hash of each secret is stored. Anyone holding a host link can run that meetup, so hosts are told to keep it to themselves.
- **What is stored:** the meetup details the host types (name, host's name, type, date, time, place, optional Google Maps link, description, extra info, limit, settings), an optional cover image (re-encoded by `src/image-sanitize.js`, metadata stripped), each answer's typed name and yes/maybe/no, host updates, and reports. Every write stores a salted IP hash for rate limiting, never the address.
- **What is shown:** names follow the host's setting (anyone with the link, only people who have answered, or only the host); counts are shown to anyone who can open the meetup. Phone numbers, emails and handles are rejected in every text field. No secret, hash or IP hash is ever returned by the API.
- **Access:** unlisted meetups need the link (a 10-character random id). Invite-only ones also need an invite code the host can replace, which locks out the old link for anyone who has not answered. Public ones stay `noindex` until the owner approves them in `/backend`, and any edit needs approval again. Three reports from different IPs hide a meetup until the owner keeps or removes it.
- **Limits:** 5 new meetups an hour per IP, 200 answers or host actions an hour per IP (kept apart from the plan counter so a group on one office network is not blocked), 500 answers and 30 updates per meetup, 2,000 upcoming meetups in total.

## Deployment settings
It needs all of these in the deployment (names only):

- `DB` — a bound D1 database with the `migrations/` schema applied.
- `ADMIN_PASSPHRASE` — a Cloudflare secret; the owner's review login.
- `HASH_SALT` — a dedicated secret for salting stored IP hashes. Set this explicitly: if it is omitted the salt is derived from `ADMIN_PASSPHRASE`, which couples a credential to the data salt and silently re-buckets every stored hash whenever the passphrase rotates.

## Before changing it

- Re-run `npm test` and re-check the behaviour above.
- Confirm the hardening in `functions/_lib/api.js`: same-origin checks, per-IP hourly limits, honeypot and minimum-fill-time screening that short-circuit before any database write, body-size limits enforced against the bytes actually read (not the `Content-Length` header), server-side image metadata stripping, and an HMAC-signed `HttpOnly; Secure; SameSite=Strict` admin session.
- Add response headers at the edge. `public/_headers` ships a baseline Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a referrer policy and a permissions policy for the static site; review it when the backend is introduced.
- Keep private vulnerability reporting enabled (see top) and do not open a public issue for vulnerabilities.
