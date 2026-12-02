'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import { ArrowRight, Trophy, Users } from 'lucide-react';
import type { GameAdapter } from '@/games/types';

interface GameCardProps {
  game: GameAdapter;
  topScore?: { username: string; score: number } | null;
  playCount?: number;
}

export function GameCard({ game, topScore, playCount }: GameCardProps) {
  return (
    <Link
      href={`/games/${game.id}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border bg-card transition-all duration-200',
        'hover:shadow-lg hover:border-primary/50 hover:-translate-y-1'
      )}
      aria-label={`玩 ${game.name}`}
    >
      <div className="relative flex h-48 w-full items-center justify-center bg-muted p-8">
        <span className="text-7xl sm:text-9xl" role="img" aria-label={game.icon}>
          {game.icon}
        </span>
        <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-lg sm:text-xl font-bold text-foreground">{game.name}</h3>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground">
            {game.category}
          </span>
        </div>
        <p className="mt-2 flex-1 text-sm text-muted-foreground line-clamp-2">{game.description}</p>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {topScore && (
            <div className="flex items-center gap-1.5" title="最高分">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              <span className="font-medium text-foreground">{topScore.score.toLocaleString()}</span>
              <span className="text-[10px]">by {topScore.username}</span>
            </div>
          )}
          {playCount !== undefined && (
            <div className="flex items-center gap-1.5" title="總遊玩次數">
              <Users className="h-3.5 w-3.5" />
              <span>{playCount}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t px-4 py-3 bg-muted/50">
        <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
          開始遊戲
        </span>
        <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors group-hover:translate-x-1" />
      </div>
    </Link>
  );
}