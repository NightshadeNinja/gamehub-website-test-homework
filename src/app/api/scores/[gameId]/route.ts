import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getGame } from '@/games/registry';
import type { GameResult } from '@/games/types';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ gameId: string }> }
) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) {
    return NextResponse.json({ error: '找不到遊戲' }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: '請先登入' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '無效的 JSON' }, { status: 400 });
  }

  const result = body as GameResult;

  if (typeof result?.score !== 'number' || !Number.isFinite(result.score)) {
    return NextResponse.json({ error: '分數必須是數字' }, { status: 400 });
  }

  // Games may expose server-side plausibility checks.
  if (game.validate) {
    const verdict = game.validate(result);
    if (!verdict.ok) {
      return NextResponse.json({ error: verdict.reason ?? '無效的分數' }, { status: 400 });
    }
  }

  const { error } = await supabase.from('game_sessions').insert({
    user_id: user.id,
    game_id: gameId,
    score: Math.round(result.score),
    duration_sec: result.durationSec ?? null,
    metadata: result.metadata ?? {},
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
