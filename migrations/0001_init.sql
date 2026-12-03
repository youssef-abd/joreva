-- Joreva, phase 2: accounts, marks, preferences and a privacy-light usage log.
CREATE TABLE users (
  id TEXT PRIMARY KEY,               -- random UUID, never the Google id
  google_sub TEXT UNIQUE NOT NULL,   -- Google's stable account id
  email TEXT,
  name TEXT,
  created_at INTEGER NOT NULL,       -- unix ms
  last_seen_at INTEGER NOT NULL
);
CREATE TABLE marks (
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,              -- 10 hex characters, the feed's role id
  s TEXT NOT NULL,                   -- applied | skipped
  t INTEGER NOT NULL,                -- when the mark was made (unix ms, from the browser)
  company TEXT, title TEXT, loc TEXT, -- kept so a copy of the role elsewhere stays recognised after the role leaves the feed
  PRIMARY KEY (user_id, job_id)
);
CREATE TABLE prefs (
  user_id TEXT PRIMARY KEY,
  json TEXT NOT NULL,                -- {hidden: [regions], seen: [regions], t}
  t INTEGER NOT NULL
);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  name TEXT NOT NULL,                -- signup | login | mark_applied | mark_skipped
  day TEXT NOT NULL,                 -- YYYY-MM-DD (UTC)
  created_at INTEGER NOT NULL
);
CREATE INDEX events_day ON events (day);
