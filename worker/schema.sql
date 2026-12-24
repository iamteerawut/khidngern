CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  owner_secret_hash TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  revoked INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  snapshot BLOB NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS backups_expiry ON backups(expires_at);
