-- 0002_add_racing_game.sql
-- Register the racing game (極速賽車) in the games table.
-- Without this row, inserting into game_sessions violates the
-- game_sessions.game_id -> games.id foreign key, so every racing
-- score submission fails with a 500.
-- Run in Supabase Dashboard > SQL Editor.

insert into public.games (id, name, description, icon, category) values
  ('racing', '極速賽車', '俯視角直向捲動賽道，閃避障礙車，挑戰極限速度', '🏎️', 'arcade')
on conflict (id) do nothing;
