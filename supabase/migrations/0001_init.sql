-- 0001_init.sql
-- Complete database schema for Game Platform
-- Run this in Supabase Dashboard > SQL Editor

-- 0. Enable required extensions
create extension if not exists "pgcrypto";

-- 1. profiles table (mirror of auth.users with username)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- Trigger: create profile on user signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- RLS for profiles
alter table public.profiles enable row level security;
create policy "profiles_select_all" on public.profiles for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- 2. games table (game registry)
create table public.games (
  id text primary key,
  name text not null,
  description text,
  icon text,
  category text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;
create policy "games_select_authenticated" on public.games for select to authenticated using (is_active);

-- Seed initial games
insert into public.games (id, name, description, icon, category) values
  ('2048', '2048', '滑動合併數字，挑戰 2048', '🔢', 'puzzle'),
  ('snake', '貪吃蛇', '經典貪吃蛇，吃蘋果變長', '🐍', 'arcade'),
  ('memory-match', '記憶翻牌', '翻開配對，測試記憶力', '🧠', 'card')
on conflict (id) do nothing;

-- 3. game_sessions table (every round played)
create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null references public.games(id) on delete cascade,
  score bigint not null,
  duration_sec integer,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index idx_sessions_game_score on public.game_sessions (game_id, score desc);
create index idx_sessions_user on public.game_sessions (user_id, created_at desc);

alter table public.game_sessions enable row level security;
create policy "sessions_insert_own" on public.game_sessions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "sessions_select_all" on public.game_sessions
  for select to authenticated using (true);

-- 4. game_best_scores table (per-user per-game best score for leaderboards)
create table public.game_best_scores (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null references public.games(id) on delete cascade,
  best_score bigint not null,
  plays integer not null default 1,
  last_played_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

alter table public.game_best_scores enable row level security;
create policy "best_insert_own" on public.game_best_scores
  for insert to authenticated with check (auth.uid() = user_id);
create policy "best_update_own" on public.game_best_scores
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "best_select_all" on public.game_best_scores
  for select to authenticated using (true);

-- 5. Trigger: update best_score when new session inserted
create or replace function public.update_best_score()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.game_best_scores (user_id, game_id, best_score, plays, last_played_at)
  values (new.user_id, new.game_id, new.score, 1, new.created_at)
  on conflict (user_id, game_id) do update set
    best_score = greatest(public.game_best_scores.best_score, new.score),
    plays = public.game_best_scores.plays + 1,
    last_played_at = new.created_at;
  return new;
end $$;

create trigger trigger_update_best_score
  after insert on public.game_sessions
  for each row execute procedure public.update_best_score();

-- 6. Helpful views
create or replace view public.leaderboard_view as
select
  g.id as game_id,
  g.name as game_name,
  g.icon as game_icon,
  b.user_id,
  p.username,
  b.best_score,
  b.plays,
  b.last_played_at,
  row_number() over (partition by g.id order by b.best_score desc, b.last_played_at asc) as rank
from public.game_best_scores b
join public.games g on g.id = b.game_id
join public.profiles p on p.id = b.user_id
where g.is_active;

-- Grant access to authenticated users
grant select on public.leaderboard_view to authenticated;