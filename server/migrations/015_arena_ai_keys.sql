ALTER TABLE battles ADD COLUMN round_ms INTEGER;
ALTER TABLE battles ADD COLUMN config TEXT NOT NULL DEFAULT '{}';
ALTER TABLE battles ADD COLUMN bot_seed TEXT;
ALTER TABLE questions ADD COLUMN key_state TEXT NOT NULL DEFAULT 'definitive';
ALTER TABLE questions ADD COLUMN organization TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN position TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN reference_date TEXT NOT NULL DEFAULT '';
ALTER TABLE mascot_profiles ADD COLUMN frequency TEXT NOT NULL DEFAULT 'balanced';
CREATE TABLE IF NOT EXISTS answer_key_versions (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE, revision INTEGER NOT NULL,
  state TEXT NOT NULL, accepted TEXT NOT NULL, explanation TEXT NOT NULL, alternatives TEXT NOT NULL,
  steps TEXT NOT NULL, provenance TEXT NOT NULL, source_url TEXT NOT NULL, reference_date TEXT NOT NULL,
  reason TEXT NOT NULL, created_at BIGINT NOT NULL, editor TEXT REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY(question_id,revision)
);
CREATE TABLE IF NOT EXISTS exam_documents (
  id TEXT PRIMARY KEY,title TEXT NOT NULL,board TEXT NOT NULL,organization TEXT NOT NULL,position TEXT NOT NULL,
  year INTEGER NOT NULL,url TEXT NOT NULL,stage TEXT NOT NULL,rights TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS questions_key_filters ON questions(status,key_state,subject,topic);
CREATE INDEX IF NOT EXISTS questions_org_position ON questions(organization,position);
CREATE TABLE IF NOT EXISTS answer_key_receipts (
  attempt TEXT PRIMARY KEY REFERENCES answers(id) ON DELETE CASCADE, content TEXT NOT NULL
);
