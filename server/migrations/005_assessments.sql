CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL, board TEXT NOT NULL DEFAULT '', penalty INTEGER NOT NULL DEFAULT 0,
  items TEXT NOT NULL, responses TEXT NOT NULL DEFAULT '[]',
  start_at BIGINT NOT NULL, due_at BIGINT NOT NULL, item_at BIGINT NOT NULL,
  finish_at BIGINT, grade INTEGER, correct INTEGER
);
CREATE INDEX IF NOT EXISTS assessments_user_mode ON assessments(user_id, mode, finish_at);
