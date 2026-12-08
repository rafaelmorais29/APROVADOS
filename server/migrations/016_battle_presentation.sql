ALTER TABLE battles ADD COLUMN arena_phase TEXT;
ALTER TABLE battle_players ADD COLUMN unlocks TEXT NOT NULL DEFAULT '[]';
ALTER TABLE assessments ADD COLUMN activity_title TEXT NOT NULL DEFAULT '';
