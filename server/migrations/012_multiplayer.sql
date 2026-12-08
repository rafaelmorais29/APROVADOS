ALTER TABLE battles ADD COLUMN mode TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE battles ADD COLUMN finish_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE battle_queue ADD COLUMN mode TEXT NOT NULL DEFAULT 'standard';
CREATE TABLE IF NOT EXISTS battle_players (
  battle_id TEXT NOT NULL REFERENCES battles(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seen_at BIGINT NOT NULL, left_at BIGINT, eliminated INTEGER, place INTEGER,tied INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(battle_id,user_id)
);
INSERT INTO battle_players (battle_id,user_id,seen_at) SELECT id,player_a,created_at FROM battles WHERE 1=1 ON CONFLICT DO NOTHING;
INSERT INTO battle_players (battle_id,user_id,seen_at) SELECT id,player_b,created_at FROM battles WHERE 1=1 ON CONFLICT DO NOTHING;
UPDATE battle_players SET score=COALESCE((SELECT SUM(points) FROM battle_rounds r WHERE r.battle_id=battle_players.battle_id AND r.user_id=battle_players.user_id),0);
UPDATE battle_players SET place=CASE WHEN score<(SELECT MAX(b.score) FROM battle_players b WHERE b.battle_id=battle_players.battle_id) THEN 2 ELSE 1 END,
  tied=CASE WHEN score=(SELECT MAX(b.score) FROM battle_players b WHERE b.battle_id=battle_players.battle_id)
       AND score=(SELECT MIN(b.score) FROM battle_players b WHERE b.battle_id=battle_players.battle_id) THEN 1 ELSE 0 END
  WHERE EXISTS(SELECT 1 FROM battles b WHERE b.id=battle_players.battle_id AND b.finished_at IS NOT NULL);
CREATE INDEX IF NOT EXISTS battle_players_user ON battle_players(user_id,battle_id);
CREATE TABLE IF NOT EXISTS battle_rewards (
  battle_id TEXT PRIMARY KEY REFERENCES battles(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_day TEXT NOT NULL,opponents TEXT NOT NULL,xp INTEGER NOT NULL, UNIQUE(user_id,reward_day,opponents)
);
CREATE TABLE IF NOT EXISTS multiplayer_rooms (
  id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,host TEXT REFERENCES users(id) ON DELETE SET NULL,
  scope INTEGER NOT NULL,name TEXT NOT NULL,mode TEXT NOT NULL,subject TEXT NOT NULL,capacity INTEGER NOT NULL,
  battle_id TEXT REFERENCES battles(id) ON DELETE SET NULL,created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS room_members (
  room_id TEXT NOT NULL REFERENCES multiplayer_rooms(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at BIGINT NOT NULL,PRIMARY KEY(room_id,user_id)
);
CREATE INDEX IF NOT EXISTS room_members_user ON room_members(user_id,room_id);
