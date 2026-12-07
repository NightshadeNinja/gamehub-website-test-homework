-- 0004_add_aim_trainer_game.sql
-- Register the aim trainer game (瞄準測試) in the games table.
-- The aim trainer was committed (1145868) without a games-table row;
-- without it, inserting into game_sessions violates the
-- game_sessions.game_id -> games.id foreign key, so every aim
-- trainer score submission fails with a 500.
-- Run in Supabase Dashboard > SQL Editor.

insert into public.games (id, name, description, icon, category) values
  ('aim-trainer', '瞄準測試', '限時點擊目標，考驗反應速度與精準度', '🎯', 'action')
on conflict (id) do nothing;
