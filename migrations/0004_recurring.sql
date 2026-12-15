-- The recurring to-do list. checked_on is the Los Angeles date the item was last checked,
-- so an item reads as checked only on that day and unchecks itself at midnight.
CREATE TABLE IF NOT EXISTS recurring (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  checked_on TEXT,
  added_at TEXT NOT NULL DEFAULT (datetime('now'))
);
