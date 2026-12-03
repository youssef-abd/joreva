-- Joreva, rate limits and error reports.
CREATE TABLE ratelimit (
  key TEXT PRIMARY KEY,   -- "<what>:<user id or ip>:<window number>"
  n INTEGER NOT NULL,     -- requests counted in that window
  exp INTEGER NOT NULL    -- unix ms after which the row can be deleted
);
CREATE TABLE errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,   -- server | page
  path TEXT,              -- which address broke (no query string)
  message TEXT,           -- the error, cut to 500 characters
  day TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX errors_day ON errors (day);
