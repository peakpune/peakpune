-- Biryani party RSVP: how many veg and non veg plates each person is bringing.
-- Names are public on the event page (the owner asked for a running total people can see).
-- No phone, no email. IPs are stored only as salted hashes, same as plans.
-- The API also creates this table on first use, so the endpoint works before a migration run.
CREATE TABLE IF NOT EXISTS biryani_rsvp (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  veg INTEGER NOT NULL,
  nonveg INTEGER NOT NULL,
  secret TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ip_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS biryani_rsvp_created ON biryani_rsvp (created_at);
