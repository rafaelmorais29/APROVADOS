ALTER TABLE users ADD COLUMN profile_access TEXT NOT NULL DEFAULT 'public';
ALTER TABLE users ADD COLUMN presence_access TEXT NOT NULL DEFAULT 'friends';
ALTER TABLE users ADD COLUMN stats_access TEXT NOT NULL DEFAULT 'private';
ALTER TABLE users ADD COLUMN ranking_visible INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN auto_share INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_seen BIGINT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN notification_off TEXT NOT NULL DEFAULT '[]';
ALTER TABLE social_posts ADD COLUMN audience TEXT NOT NULL DEFAULT 'public';
CREATE INDEX IF NOT EXISTS social_posts_cursor ON social_posts(created_at,id);
CREATE TABLE IF NOT EXISTS social_reactions (
  post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL, PRIMARY KEY(post_id,user_id)
);
CREATE TABLE IF NOT EXISTS activity_notifications (
  id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,category TEXT NOT NULL,
  title TEXT NOT NULL, path TEXT NOT NULL, event_key TEXT NOT NULL, created_at BIGINT NOT NULL, read_at BIGINT,
  UNIQUE(user_id,event_key)
);
CREATE INDEX IF NOT EXISTS notifications_user_time ON activity_notifications(user_id,created_at,id);
CREATE TABLE IF NOT EXISTS earned_achievements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL,
  label TEXT NOT NULL, icon TEXT NOT NULL, earned_at BIGINT NOT NULL, PRIMARY KEY(user_id,code)
);
