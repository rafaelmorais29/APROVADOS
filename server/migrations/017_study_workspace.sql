CREATE TABLE user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'system',
  journey TEXT NOT NULL DEFAULT 'map'
);
CREATE TABLE answer_details (
  attempt TEXT PRIMARY KEY REFERENCES answers(id) ON DELETE CASCADE,
  context TEXT NOT NULL,
  activity_id TEXT,
  duration_ms INTEGER
);
CREATE INDEX answers_user_activity_date ON answers(user_id,created_at,id);
ALTER TABLE battle_rounds ADD COLUMN elapsed_ms INTEGER;
ALTER TABLE goals ADD COLUMN exam_taken INTEGER NOT NULL DEFAULT 0;
CREATE TABLE question_review_state (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  mastered_at BIGINT NOT NULL,
  PRIMARY KEY(user_id,question_id)
);
CREATE TABLE calendar_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  date TEXT NOT NULL,
  state TEXT NOT NULL
);
CREATE INDEX calendar_entries_owner_date ON calendar_entries(user_id,date);
CREATE TABLE intensive_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  settings TEXT NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  finished_at BIGINT
);
CREATE INDEX intensive_sessions_owner_date ON intensive_sessions(user_id,created_at);
CREATE TABLE intensive_steps (
  session_id TEXT NOT NULL REFERENCES intensive_sessions(id) ON DELETE CASCADE,
  stage INTEGER NOT NULL,
  assessment_id TEXT NOT NULL UNIQUE REFERENCES assessments(id) ON DELETE CASCADE,
  PRIMARY KEY(session_id,stage)
);
CREATE TABLE exam_workspace (
  assessment_id TEXT PRIMARY KEY REFERENCES assessments(id) ON DELETE CASCADE,
  contest TEXT NOT NULL,
  position TEXT NOT NULL,
  current_item INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE exam_drafts (
  assessment_id TEXT NOT NULL REFERENCES exam_workspace(assessment_id) ON DELETE CASCADE,
  item INTEGER NOT NULL,
  selection INTEGER,
  marked INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(assessment_id,item)
);
CREATE TABLE bot_cups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at BIGINT NOT NULL
);
CREATE INDEX bot_cups_owner ON bot_cups(user_id,created_at);
CREATE TABLE bot_cup_matches (
  cup_id TEXT NOT NULL REFERENCES bot_cups(id) ON DELETE CASCADE,
  stage INTEGER NOT NULL,
  battle_id TEXT NOT NULL UNIQUE REFERENCES battles(id) ON DELETE CASCADE,
  PRIMARY KEY(cup_id,stage)
);
