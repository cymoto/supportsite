-- A site-wide cap on keypad tries, so guessing from many addresses at once still runs out.
-- One row per kind of try, counting tries in the current hour.
CREATE TABLE IF NOT EXISTS global_tries (
  kind TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  tries INTEGER NOT NULL
);
