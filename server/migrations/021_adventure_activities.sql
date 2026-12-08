CREATE TABLE IF NOT EXISTS adventure_special_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL, goal_id TEXT NOT NULL, world TEXT NOT NULL, stage TEXT NOT NULL,
  pass_rate INTEGER NOT NULL, xp INTEGER NOT NULL, coins INTEGER NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0, best_rate INTEGER,
  battle_id TEXT UNIQUE REFERENCES battles(id) ON DELETE CASCADE,
  intensive_id TEXT UNIQUE REFERENCES intensive_sessions(id) ON DELETE CASCADE,
  CHECK ((battle_id IS NULL AND intensive_id IS NOT NULL) OR (battle_id IS NOT NULL AND intensive_id IS NULL))
);
CREATE INDEX IF NOT EXISTS adventure_special_player ON adventure_special_runs(user_id,scope,world,stage);
