CREATE TABLE event_workspaces (
  event_id TEXT PRIMARY KEY REFERENCES study_events(id) ON DELETE CASCADE,
  code TEXT UNIQUE,
  settings TEXT NOT NULL,
  snapshot TEXT
);
CREATE TABLE event_workbook_entries (
  event_id TEXT NOT NULL REFERENCES event_workspaces(event_id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assessment_id TEXT NOT NULL UNIQUE REFERENCES assessments(id) ON DELETE CASCADE,
  released INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(event_id,user_id)
);
CREATE TABLE group_focus_sessions (
  id TEXT PRIMARY KEY,group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,starts_at BIGINT NOT NULL,ends_at BIGINT NOT NULL
);
CREATE INDEX group_focus_latest ON group_focus_sessions(group_id,ends_at);
CREATE TABLE group_focus_members (
  session_id TEXT NOT NULL REFERENCES group_focus_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,joined_at BIGINT NOT NULL,
  PRIMARY KEY(session_id,user_id)
);
