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

CREATE TABLE IF NOT EXISTS owner_trips (
  id TEXT PRIMARY KEY,
  owner_secret_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  start_date TEXT,
  end_date TEXT,
  currency TEXT,
  rates_fetched_at INTEGER,
  revision INTEGER NOT NULL,
  share_state TEXT NOT NULL DEFAULT 'private',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS trip_rates (
  trip_id TEXT NOT NULL,
  currency TEXT NOT NULL,
  rate REAL NOT NULL,
  PRIMARY KEY (trip_id, currency)
);

CREATE TABLE IF NOT EXISTS members (
  trip_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  prompt_pay_id TEXT,
  share_prompt_pay INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL,
  PRIMARY KEY (trip_id, id)
);

CREATE TABLE IF NOT EXISTS fund_entries (
  trip_id TEXT NOT NULL,
  id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  amount REAL NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY (trip_id, id)
);

CREATE TABLE IF NOT EXISTS expenses (
  trip_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL,
  rate REAL NOT NULL,
  thb REAL NOT NULL,
  payer TEXT NOT NULL,
  ts INTEGER NOT NULL,
  split_mode TEXT,
  place TEXT,
  paid_back INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (trip_id, id)
);

CREATE TABLE IF NOT EXISTS expense_splits (
  trip_id TEXT NOT NULL,
  expense_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  weight REAL,
  PRIMARY KEY (trip_id, expense_id, member_id)
);

CREATE TABLE IF NOT EXISTS payments (
  trip_id TEXT NOT NULL,
  id TEXT NOT NULL,
  from_member TEXT NOT NULL,
  to_member TEXT NOT NULL,
  amount REAL NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY (trip_id, id)
);

CREATE INDEX IF NOT EXISTS expenses_trip_ts ON expenses(trip_id, ts);
CREATE INDEX IF NOT EXISTS fund_trip_ts ON fund_entries(trip_id, ts);
CREATE INDEX IF NOT EXISTS payments_trip_ts ON payments(trip_id, ts);
