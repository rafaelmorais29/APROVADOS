CREATE TABLE IF NOT EXISTS adventure_runs (
  assessment_id TEXT PRIMARY KEY REFERENCES assessments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL, goal_id TEXT NOT NULL, world TEXT NOT NULL, stage TEXT NOT NULL,
  pass_rate INTEGER NOT NULL, xp INTEGER NOT NULL, coins INTEGER NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0, best_rate INTEGER, created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS adventure_runs_player ON adventure_runs(user_id,scope,world,stage);
CREATE TABLE IF NOT EXISTS adventure_rewards (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  world TEXT NOT NULL, stage TEXT NOT NULL, xp INTEGER NOT NULL, coins INTEGER NOT NULL, earned_at BIGINT NOT NULL,
  PRIMARY KEY(user_id,world,stage)
);
CREATE TABLE IF NOT EXISTS adventure_discoveries (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  world TEXT NOT NULL, found_at BIGINT NOT NULL, PRIMARY KEY(user_id,world)
);
