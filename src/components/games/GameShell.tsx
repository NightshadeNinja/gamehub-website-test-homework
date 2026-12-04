'use client';

import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { submitScore } from '@/lib/scores';
import type { GameAdapter, GameResult } from '@/games/types';
import { getGame } from '@/games/registry';

interface GameShellProps {
  gameId: string;
  user: { id: string; username: string };
}

export function GameShell({ gameId, user }: GameShellProps) {
  const [game, setGame] = useState<GameAdapter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const g = getGame(gameId);
    if (!g) {
      setError(`找不到遊戲：${gameId}`);
    } else {
      setGame(g);
    }
    setLoading(false);
  }, [gameId]);

  const handleScore = async (result: GameResult) => {
    try {
      await submitScore(gameId, result);
    } catch (err) {
      // Log full error details for debugging - stringify to see all properties
      console.error('Failed to submit score:', JSON.stringify(err, Object.getOwnPropertyNames(err)));
      // Also log raw for inspection
      console.error('Raw error:', err);
      // Could show a toast here
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-center text-muted-foreground">
          <p className="text-lg font-medium">{error || '遊戲載入失敗'}</p>
          <p className="text-sm mt-1">請稍後再試或回首頁選擇其他遊戲</p>
        </div>
      </div>
    );
  }

  const GameComponent = game.Component;

  return (
    <div className="w-full">
      <GameComponent user={user} onScore={handleScore} />
    </div>
  );
}