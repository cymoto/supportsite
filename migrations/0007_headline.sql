-- The positive note at the top of the page. There is only ever row id 1.
CREATE TABLE IF NOT EXISTS headline (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  body TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
