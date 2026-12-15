-- The to-do list. Checking an item off deletes its row.
CREATE TABLE IF NOT EXISTS todos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now'))
);
