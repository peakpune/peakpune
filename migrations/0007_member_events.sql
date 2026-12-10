-- Member events: the organiser's first name, the about text and a headcount cap.
-- The plan row itself keeps the shared fields (where, meeting point, date, start time, the WhatsApp
-- chat link) and the approval status, so /backend and the report queue work exactly as before.
-- The raw WhatsApp number is never stored on its own: it lives only inside the chat link, which is
-- what the "Message <name> on WhatsApp" button opens. Nothing prints the number as text.
-- The API also creates this table on first use, so the section works before a migration run.
CREATE TABLE IF NOT EXISTS plan_details (
  plan_id TEXT PRIMARY KEY,
  organiser TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  max_people INTEGER NOT NULL DEFAULT 0
);
