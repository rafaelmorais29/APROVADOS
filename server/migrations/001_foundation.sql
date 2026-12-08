CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '',
  career TEXT NOT NULL DEFAULT '', contest TEXT NOT NULL DEFAULT '',
  subjects TEXT NOT NULL DEFAULT '[]', experience TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT 'violet', role TEXT NOT NULL DEFAULT 'student',
  verified INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS email_tokens (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS email_tokens_user ON email_tokens(user_id, kind);
CREATE TABLE IF NOT EXISTS careers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
  icon TEXT NOT NULL, color TEXT NOT NULL, subjects TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS contests (
  id TEXT PRIMARY KEY, career TEXT NOT NULL REFERENCES careers(id),
  name TEXT NOT NULL, description TEXT NOT NULL, positions TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY, prompt TEXT NOT NULL, alternatives TEXT NOT NULL,
  solution INTEGER NOT NULL, explanation TEXT NOT NULL,
  subject TEXT NOT NULL, topic TEXT NOT NULL, subtopic TEXT NOT NULL DEFAULT '',
  board TEXT NOT NULL DEFAULT '', contest TEXT REFERENCES contests(id),
  year INTEGER, difficulty TEXT NOT NULL, kind TEXT NOT NULL, source TEXT NOT NULL,
  origin TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '', status TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS questions_catalog ON questions(status, subject, topic, difficulty);
CREATE INDEX IF NOT EXISTS questions_contest ON questions(contest);
CREATE TABLE IF NOT EXISTS answers (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id), selection INTEGER NOT NULL,
  correct INTEGER NOT NULL, xp INTEGER NOT NULL, created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS answers_user ON answers(user_id, created_at);
CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id), PRIMARY KEY(user_id, question_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id), reason TEXT NOT NULL,
  created_at BIGINT NOT NULL, UNIQUE (user_id, question_id)
);
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, career TEXT NOT NULL REFERENCES careers(id),
  description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL REFERENCES groups(id), user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(group_id, user_id)
);
