'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Leaderboard } from '@/components/games/Leaderboard';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/components/auth/AuthProvider';
import { getGame } from '@/games/registry';
import { ArrowLeft, Play, Trophy } from 'lucide-react';

export default function LeaderboardPage() {
  const params = useParams();
  const gameId = params.gameId as string;
  const { user } = useAuth();
  const [game, setGame] = useState<ReturnType<typeof getGame> | null>(null);

  useEffect(() => {
    setGame(getGame(gameId));
  }, [gameId]);

  if (!game) {
    return (
      <div className="text-center py-16">
        <h1 className="text-2xl font-bold mb-2">找不到遊戲</h1>
        <p className="text-muted-foreground mb-4">遊戲 <code>{gameId}</code> 不存在或已下架</p>
        <Link href="/">
          <Button variant="outline">返回首頁</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href={`/games/${gameId}`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          返回 {game.name}
        </Link>
        <Link href={`/games/${gameId}`}>
          <Button size="sm" className="gap-2">
            <Play className="h-4 w-4" />
            玩這個遊戲
          </Button>
        </Link>
      </div>

      {/* Header */}
      <div className="flex items-center gap-4">
        <span className="text-5xl" role="img" aria-label={game.icon}>{game.icon}</span>
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Trophy className="h-7 w-7 text-amber-500" />
            {game.name} 排行榜
          </h1>
          <p className="text-muted-foreground mt-1">{game.description}</p>
        </div>
      </div>

      {/* Leaderboard */}
      <Leaderboard gameId={gameId} currentUserId={user?.id} limit={20} />
    </div>
  );
}