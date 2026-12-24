CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  snapshot BLOB NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS backups_expiry ON backups(expires_at);
