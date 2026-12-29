-- Joreva, weekly e-mail alert. A row = this user asked for the Monday e-mail; deleting the row = unsubscribed.
CREATE TABLE alerts (
  user_id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,   -- random, only used in the one-click unsubscribe link of the e-mail
  created_at INTEGER NOT NULL,  -- unix ms
  last_sent INTEGER             -- unix ms of the last e-mail, NULL = never sent yet
);
