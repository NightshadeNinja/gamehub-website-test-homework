'use client';

import { GameCard } from '@/components/games/GameCard';
import { getActiveGames } from '@/games/registry';
import { Gamepad2 } from 'lucide-react';

export default function GamesPage() {
  const games = getActiveGames();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">所有遊戲</h1>
        <p className="text-muted-foreground mt-1">
          目前共有 {games.length} 款遊戲可玩，點選卡片即可開始
        </p>
      </div>

      {games.length === 0 ? (
        <div className="text-center py-16">
          <Gamepad2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
          <p className="text-muted-foreground">目前沒有可用的遊戲</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}