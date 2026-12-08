CREATE TABLE IF NOT EXISTS study_events (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,metric TEXT NOT NULL,subject TEXT NOT NULL,board TEXT NOT NULL,
  group_id TEXT REFERENCES groups(id) ON DELETE SET NULL,starts_at BIGINT NOT NULL,ends_at BIGINT NOT NULL,settled_at BIGINT
);
CREATE TABLE IF NOT EXISTS event_members (
  event_id TEXT NOT NULL REFERENCES study_events(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL,joined_at BIGINT,score INTEGER,place INTEGER, PRIMARY KEY(event_id,user_id)
);
CREATE INDEX IF NOT EXISTS event_members_user ON event_members(user_id,event_id);
CREATE TABLE IF NOT EXISTS competitive_seasons (
  id TEXT PRIMARY KEY,starts_at BIGINT NOT NULL,ends_at BIGINT NOT NULL, scope INTEGER NOT NULL,closed_at BIGINT
);
ALTER TABLE groups ADD COLUMN owner TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE groups ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE groups ADD COLUMN emblem TEXT NOT NULL DEFAULT 'book';
ALTER TABLE groups ADD COLUMN weekly_goal INTEGER NOT NULL DEFAULT 30;
ALTER TABLE group_members ADD COLUMN role TEXT NOT NULL DEFAULT 'member';
ALTER TABLE group_members ADD COLUMN joined_at BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS group_requests (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_at BIGINT NOT NULL,kind TEXT NOT NULL,PRIMARY KEY(group_id,user_id)
);
CREATE TABLE IF NOT EXISTS group_messages (
  id TEXT PRIMARY KEY,group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS group_reports (
  message_id TEXT NOT NULL REFERENCES group_messages(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,created_at BIGINT NOT NULL,PRIMARY KEY(message_id,user_id)
);
CREATE INDEX IF NOT EXISTS group_messages_feed ON group_messages(group_id,created_at,id);
