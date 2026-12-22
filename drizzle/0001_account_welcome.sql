CREATE TABLE account_welcome (
  uid TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  content_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  lease_until INTEGER,
  sent_at INTEGER,
  provider_id TEXT
);
