import { createClient } from '@/lib/supabase/client';
import type { GameResult } from '@/games/types';

/**
 * PostgREST embeds to-one relations as an object, but the generated types
 * may declare them as arrays. Normalize to a single value (or null).
 */
function one<T>(rel: T | T[] | null | undefined): T | null {
  if (rel == null) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

export async function submitScore(gameId: string, result: GameResult) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  console.log('submitScore: user', user?.id, 'gameId', gameId, 'result', result);

  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase.from('game_sessions').insert({
    user_id: user.id,
    game_id: gameId,
    score: result.score,
    duration_sec: result.durationSec,
    metadata: result.metadata,
  });

  if (error) {
    console.error('Supabase insert error:', JSON.stringify(error, Object.getOwnPropertyNames(error)));
    throw error;
  }
  return { success: true };
}

export async function fetchLeaderboard(gameId: string, limit = 20) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('game_best_scores')
    .select(`
      best_score,
      plays,
      last_played_at,
      user_id,
      profiles:user_id (username)
    `)
    .eq('game_id', gameId)
    .order('best_score', { ascending: false })
    .order('last_played_at', { ascending: true })
    .limit(limit);

  if (error) throw error;

  return data?.map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    username: one(row.profiles)?.username || 'Unknown',
    bestScore: row.best_score,
    plays: row.plays,
    lastPlayedAt: row.last_played_at,
  })) || [];
}

export async function fetchMyHistory(userId: string, limit = 20) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('game_sessions')
    .select(`
      score,
      duration_sec,
      metadata,
      created_at,
      game_id,
      games:game_id (name, icon)
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;

  return data || [];
}

export async function fetchMyGames(userId: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('game_best_scores')
    .select(`
      game_id,
      best_score,
      plays,
      last_played_at,
      games:game_id (name, icon, category)
    `)
    .eq('user_id', userId)
    .order('last_played_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

export async function fetchPlatformTop(limit = 10) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('game_best_scores')
    .select(`
      best_score,
      game_id,
      user_id,
      profiles:user_id (username),
      games:game_id (name, icon)
    `)
    .order('best_score', { ascending: false })
    .limit(limit);

  if (error) throw error;

  return data?.map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    username: one(row.profiles)?.username || 'Unknown',
    gameId: row.game_id,
    gameName: one(row.games)?.name || 'Unknown',
    gameIcon: one(row.games)?.icon || '🎮',
    bestScore: row.best_score,
  })) || [];
}