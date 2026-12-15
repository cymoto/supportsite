-- One table holds every list. `list` is anime, movies, manga or books.
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list TEXT NOT NULL CHECK (list IN ('anime', 'movies', 'manga', 'books')),
  title TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- The same title can't be on one list twice (case doesn't matter).
CREATE UNIQUE INDEX IF NOT EXISTS items_list_title ON items (list, title COLLATE NOCASE);

-- Starting entries.
INSERT OR IGNORE INTO items (list, title) VALUES
  ('anime', 'Bocchi the Rock!'),
  ('movies', 'Gundam recap movies'),
  ('manga', 'Mieruko-chan'),
  ('books', 'Fall of the Soviet Union');
