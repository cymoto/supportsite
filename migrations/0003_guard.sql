-- Signed-in browsers. Only a hash of each session token is kept.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

-- Wrong keypad codes and editing keys, per address and kind ('unlock' or 'write').
CREATE TABLE IF NOT EXISTS failed_tries (
  ip TEXT NOT NULL,
  kind TEXT NOT NULL,
  failures INTEGER NOT NULL,
  last_failed_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip, kind)
);
