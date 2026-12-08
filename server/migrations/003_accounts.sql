ALTER TABLE users ADD COLUMN policy_version TEXT;
ALTER TABLE users ADD COLUMN accepted_at BIGINT;
ALTER TABLE users ADD COLUMN onboarding_complete INTEGER NOT NULL DEFAULT 1;
DELETE FROM sessions AS older WHERE EXISTS (
  SELECT 1 FROM sessions AS newer WHERE newer.user_id = older.user_id AND
  (newer.expires_at > older.expires_at OR (newer.expires_at = older.expires_at AND newer.token > older.token))
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_single_account ON sessions(user_id);
