ALTER TABLE users ADD COLUMN target_contests TEXT NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS answers_question_progress ON answers(user_id, question_id, created_at);
