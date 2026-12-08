ALTER TABLE questions ADD COLUMN fingerprint TEXT;
ALTER TABLE questions ADD COLUMN license TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN reviewed_at BIGINT;
ALTER TABLE questions ADD COLUMN style_board TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS questions_unique_fingerprint ON questions(fingerprint);
CREATE INDEX IF NOT EXISTS questions_style ON questions(status, style_board, kind);
CREATE INDEX IF NOT EXISTS questions_board ON questions(status, board, kind);
CREATE TABLE IF NOT EXISTS content_references (
  id TEXT PRIMARY KEY, label TEXT NOT NULL, board TEXT NOT NULL, url TEXT NOT NULL UNIQUE, license TEXT NOT NULL
);
