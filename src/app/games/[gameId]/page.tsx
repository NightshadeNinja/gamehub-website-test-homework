'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Trophy, ArrowLeft } from 'lucide-react';
import { GameShell } from '@/components/games/GameShell';
import { Leaderboard } from '@/components/games/Leaderboard';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthGate } from '@/components/auth/AuthGate';
import { getGame } from '@/games/registry';

export default function GamePage() {
  const params = useParams();
  const gameId = params.gameId as string;
  const { loading: authLoading } = useAuth();
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const game = useMemo(() => getGame(gameId), [gameId]);

  if (authLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!game) {
    return (
      <div className="py-16 text-center">
        <h1 className="mb-2 text-2xl font-bold">找不到遊戲</h1>
        <p className="mb-6 text-muted-foreground">
          遊戲 <code>{gameId}</code> 不存在或已下架
        </p>
        <Link href="/games">
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            返回遊戲列表
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <AuthGate redirectTo="/login">
      {(currentUser) => (
        <div className="space-y-8">
          {/* Game header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="text-4xl" role="img" aria-label={game.icon}>
                {game.icon}
              </span>
              <div>
                <h1 className="text-3xl font-bold">{game.name}</h1>
                <p className="text-muted-foreground">{game.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setShowLeaderboard((v) => !v)}
              >
                <Trophy className="h-4 w-4" />
                {showLeaderboard ? '隱藏排行榜' : '顯示排行榜'}
              </Button>
              <Link href="/games">
                <Button variant="ghost" size="sm" className="gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  返回列表
                </Button>
              </Link>
            </div>
          </div>

          {/* Game board */}
          <div className="mx-auto max-w-2xl">
            <GameShell
              gameId={gameId}
              user={{ id: currentUser.id, username: usernameOf(currentUser) }}
            />
          </div>

          {/* Inline leaderboard */}
          {showLeaderboard && (
            <div className="mx-auto max-w-2xl">
              <Leaderboard gameId={gameId} currentUserId={currentUser.id} limit={20} />
            </div>
          )}

          <div className="text-center">
            <Link
              href={`/games/${gameId}/leaderboard`}
              className="text-sm text-primary hover:underline"
            >
              查看完整排行榜 →
            </Link>
          </div>
        </div>
      )}
    </AuthGate>
  );
}

function usernameOf(user: {
  user_metadata?: Record<string, unknown>;
  email?: string;
}): string {
  const fromMeta = user.user_metadata?.username;
  if (typeof fromMeta === 'string' && fromMeta) return fromMeta;
  return user.email?.split('@')[0] ?? '玩家';
}
