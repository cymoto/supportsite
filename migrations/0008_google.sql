-- Google Calendar connection. The refresh token is stored encrypted (AES-GCM, key derived from WRITE_KEY).
CREATE TABLE IF NOT EXISTS google_tokens (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  encrypted TEXT NOT NULL,
  iv TEXT NOT NULL,
  connected_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One-time "state" values for the Google sign-in, so only a sign-in this site started is accepted.
CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
