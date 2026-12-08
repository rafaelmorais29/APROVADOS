CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY, host TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL, subject TEXT NOT NULL DEFAULT '', career TEXT NOT NULL DEFAULT '',
  scope INTEGER NOT NULL, code TEXT UNIQUE, capacity INTEGER NOT NULL,
  phase TEXT NOT NULL DEFAULT 'open', round INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS tournament_members (
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, joined_at BIGINT NOT NULL,
  PRIMARY KEY(tournament_id,user_id)
);
CREATE TABLE IF NOT EXISTS tournament_fixtures (
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE, round INTEGER NOT NULL, slot INTEGER NOT NULL,
  a TEXT REFERENCES users(id) ON DELETE SET NULL, b TEXT REFERENCES users(id) ON DELETE SET NULL,
  battle_id TEXT REFERENCES battles(id) ON DELETE SET NULL, winner TEXT REFERENCES users(id) ON DELETE SET NULL,
  resolved INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(tournament_id,round,slot)
);
CREATE TABLE IF NOT EXISTS friendly_challenges (
  id TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, subject TEXT NOT NULL DEFAULT '',
  phase TEXT NOT NULL, created_at BIGINT NOT NULL, battle_id TEXT REFERENCES battles(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS tournament_members_user ON tournament_members(user_id);
CREATE INDEX IF NOT EXISTS friendly_recipient ON friendly_challenges(recipient,phase);
