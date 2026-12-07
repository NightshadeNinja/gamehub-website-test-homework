-- 0003_add_snowball_fight_game.sql
-- Register the snowball fight game (雪球大戰) in the games table.
-- Without this row, inserting into game_sessions violates the
-- game_sessions.game_id -> games.id foreign key, so every snowball
-- fight score submission fails with a 500.
-- Run in Supabase Dashboard > SQL Editor.

insert into public.games (id, name, description, icon, category) values
  ('snowball-fight', '雪球大戰', 'Roblox 風格封閉場地，挖雪球瞄準丟擲擊敗 AI 對手', '❄️', 'action')
on conflict (id) do nothing;
