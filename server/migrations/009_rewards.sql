CREATE TABLE IF NOT EXISTS challenge_claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL,
  period TEXT NOT NULL, xp INTEGER NOT NULL, coins INTEGER NOT NULL, claimed_at BIGINT NOT NULL,
  PRIMARY KEY(user_id,code,period)
);
