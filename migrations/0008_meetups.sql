-- Meetups (/cal/). A host makes a page, shares the link, people answer yes, maybe or no.
-- No accounts. The host and each attendee hold a random secret link; only its SHA-256 hash is stored.
-- No email or phone is stored. Names are what people type and may be shown on the meetup page,
-- depending on the host's list setting. IPs are stored only as salted hashes, as for plans.
-- The API also creates these tables on first use, so meetups work before a migration run.
CREATE TABLE IF NOT EXISTS meetups (
  id TEXT PRIMARY KEY, host_hash TEXT NOT NULL, invite TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL, host TEXT NOT NULL, kind TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL,
  place TEXT NOT NULL, maps TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', info TEXT NOT NULL DEFAULT '',
  max INTEGER NOT NULL DEFAULT 0, list TEXT NOT NULL DEFAULT 'everyone', access TEXT NOT NULL DEFAULT 'unlisted',
  status TEXT NOT NULL DEFAULT 'live', approved INTEGER NOT NULL DEFAULT 0, image_type TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, ip_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS meetups_date ON meetups (date);
CREATE TABLE IF NOT EXISTS meetup_rsvps (
  id TEXT PRIMARY KEY, meetup_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL, answer TEXT NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0, yes_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, ip_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS meetup_rsvps_meetup ON meetup_rsvps (meetup_id);
CREATE TABLE IF NOT EXISTS meetup_updates (id TEXT PRIMARY KEY, meetup_id TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS meetup_updates_meetup ON meetup_updates (meetup_id, created_at);
CREATE TABLE IF NOT EXISTS meetup_images (meetup_id TEXT PRIMARY KEY, type TEXT NOT NULL, bytes BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS meetup_reports (meetup_id TEXT NOT NULL, ip_hash TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (meetup_id, ip_hash));
