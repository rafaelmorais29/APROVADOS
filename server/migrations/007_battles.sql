CREATE TABLE IF NOT EXISTS battle_lock (id INTEGER PRIMARY KEY);
INSERT INTO battle_lock VALUES (1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS battle_queue (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  requested_at BIGINT NOT NULL, seen_at BIGINT NOT NULL, subject TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS battles (
  id TEXT PRIMARY KEY, player_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  player_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, items TEXT NOT NULL, subject TEXT NOT NULL,
  round INTEGER NOT NULL DEFAULT 0, closes_at BIGINT NOT NULL, created_at BIGINT NOT NULL, finished_at BIGINT
);
CREATE INDEX IF NOT EXISTS battle_player_a ON battles(player_a,finished_at);
CREATE INDEX IF NOT EXISTS battle_player_b ON battles(player_b,finished_at);
CREATE TABLE IF NOT EXISTS battle_rounds (
  battle_id TEXT NOT NULL REFERENCES battles(id) ON DELETE CASCADE,
  round INTEGER NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  selection INTEGER NOT NULL, correct INTEGER NOT NULL, points INTEGER NOT NULL, created_at BIGINT NOT NULL,
  PRIMARY KEY(battle_id,round,user_id)
);
