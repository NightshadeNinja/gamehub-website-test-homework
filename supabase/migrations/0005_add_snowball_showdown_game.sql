-- 0005_add_snowball_showdown_game.sql
-- Register the Snowball Showdown game (雪球對決) in the games table.
-- Without this row, inserting into game_sessions violates the
-- game_sessions.game_id -> games.id foreign key, so every score
-- submission from the game fails with a 500.
-- Run in Supabase Dashboard > SQL Editor.

insert into public.games (id, name, description, icon, category) values
  ('snowball-showdown', '雪球對決', '3D 封閉競技場與 AI 互丟雪球：挖雪、蓋牆、滑鏟、暴風雪中求生', '❄️', 'action')
on conflict (id) do nothing;
