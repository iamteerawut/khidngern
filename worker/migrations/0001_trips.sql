CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  owner_secret_hash TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
