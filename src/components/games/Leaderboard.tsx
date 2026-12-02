'use client';

import { useEffect, useState } from 'react';
import { cn, formatRelativeTime } from '@/lib/utils';
import { Spinner } from '@/components/ui/Spinner';
import { Trophy, User } from 'lucide-react';
import { fetchLeaderboard } from '@/lib/scores';
import type { GameAdapter } from '@/games/types';
import { getGame } from '@/games/registry';

interface LeaderboardProps {
  gameId: string;
  currentUserId?: string | null;
  limit?: number;
}

export function Leaderboard({ gameId, currentUserId, limit = 20 }: LeaderboardProps) {
  const [entries, setEntries] = useState<Awaited<ReturnType<typeof fetchLeaderboard>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<GameAdapter | null>(null);

  useEffect(() => {
    setGame(getGame(gameId) ?? null);
    let cancelled = false;

    setLoading(true);
    fetchLeaderboard(gameId, limit)
      .then((rows) => {
        if (!cancelled) setEntries(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '載入排行榜失敗');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [gameId, limit]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="font-medium">{error}</p>
      </div>
    );
  }

  const getRankClass = (rank: number) => {
    if (rank === 1) return 'text-amber-500';
    if (rank === 2) return 'text-gray-400';
    if (rank === 3) return 'text-amber-700';
    return 'text-muted-foreground';
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Trophy className="h-5 w-5 text-amber-500" />;
    if (rank === 2) return <Trophy className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Trophy className="h-5 w-5 text-amber-700" />;
    return <span className="w-5 text-right font-mono text-muted-foreground">{rank}.</span>;
  };

  return (
    <div className="space-y-2">
      {game && (
        <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="text-2xl" role="img" aria-label={game.icon}>{game.icon}</span>
          <h3 className="font-bold text-foreground">{game.name} 排行榜</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground">
            Top {limit}
          </span>
        </div>
      )}

      <div className="rounded-lg border bg-card overflow-hidden">
        <div className="grid grid-cols-[40px_1fr_auto_auto] gap-4 px-4 py-2 text-xs font-medium text-muted-foreground border-b bg-muted/50">
          <div>#</div>
          <div>玩家</div>
          <div className="text-right">分數</div>
          <div className="text-right">場次</div>
        </div>

        {entries.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <User className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>還沒有分數紀錄</p>
            <p className="text-sm mt-1">快去玩一局成為第一名！</p>
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.userId}
              className={cn(
                'grid grid-cols-[40px_1fr_auto_auto] gap-4 px-4 py-3 items-center border-b last:border-0 transition-colors',
                entry.userId === currentUserId
                  ? 'bg-primary/5 ring-1 ring-inset ring-primary'
                  : 'hover:bg-muted/30'
              )}
            >
              <div className={cn('font-bold', getRankClass(entry.rank))}>
                {getRankBadge(entry.rank)}
              </div>
              <div className="min-w-0">
                <p className={cn('font-medium truncate', entry.userId === currentUserId ? 'text-primary' : '')}>
                  {entry.username}
                  {entry.userId === currentUserId && (
                    <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-primary text-primary-foreground">我</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  最後遊玩：{formatRelativeTime(entry.lastPlayedAt)}
                </p>
              </div>
              <div className={cn('text-right font-mono font-bold', getRankClass(entry.rank))}>
                {entry.bestScore.toLocaleString()}
              </div>
              <div className="text-right text-muted-foreground font-mono">
                {entry.plays}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}