-- Adds a TV list. SQLite can't change a CHECK constraint in place,
-- so the items table is rebuilt with 'tv' allowed and every row copied over.
CREATE TABLE items_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list TEXT NOT NULL CHECK (list IN ('anime', 'tv', 'movies', 'manga', 'books')),
  title TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO items_new (id, list, title, added_at) SELECT id, list, title, added_at FROM items;
DROP TABLE items;
ALTER TABLE items_new RENAME TO items;

-- The same title can't be on one list twice (case doesn't matter).
CREATE UNIQUE INDEX IF NOT EXISTS items_list_title ON items (list, title COLLATE NOCASE);
