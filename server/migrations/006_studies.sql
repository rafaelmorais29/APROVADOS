CREATE TABLE IF NOT EXISTS notices (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  current_version INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS notice_versions (
  notice_id TEXT NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
  version INTEGER NOT NULL, title TEXT NOT NULL, organization TEXT NOT NULL, position TEXT NOT NULL,
  board TEXT NOT NULL, contest TEXT REFERENCES contests(id), exam_date TEXT NOT NULL DEFAULT '',
  syllabus TEXT NOT NULL, origin TEXT NOT NULL, source_hash TEXT NOT NULL DEFAULT '',
  saved_at BIGINT NOT NULL, PRIMARY KEY(notice_id, version)
);
CREATE INDEX IF NOT EXISTS notices_owner ON notices(user_id, created_at);
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contest TEXT REFERENCES contests(id), notice_id TEXT REFERENCES notices(id) ON DELETE SET NULL,
  title TEXT NOT NULL, position TEXT NOT NULL, exam_date TEXT NOT NULL, hours INTEGER NOT NULL,
  baseline TEXT NOT NULL, known TEXT NOT NULL, milestone INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS goals_owner ON goals(user_id, created_at);
CREATE TABLE IF NOT EXISTS primary_goals (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS study_notes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id), content TEXT NOT NULL, updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE TABLE IF NOT EXISTS review_marks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL, topic TEXT NOT NULL, reviewed_at BIGINT NOT NULL,
  PRIMARY KEY (user_id,subject,topic)
);
