'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import type { GameAdapter, GameProps, GameResult, GameValidator } from '../types';
import { useGame2048 } from './useGame2048';

const TILE_STYLES: Record<number, string> = {
  2: 'bg-[#eee4da] text-[#776e65]',
  4: 'bg-[#ede0c8] text-[#776e65]',
  8: 'bg-[#f2b179] text-white',
  16: 'bg-[#f59563] text-white',
  32: 'bg-[#f67c5f] text-white',
  64: 'bg-[#f65e3b] text-white',
  128: 'bg-[#edcf72] text-white',
  256: 'bg-[#edcc61] text-white',
  512: 'bg-[#edc850] text-white',
  1024: 'bg-[#edc53f] text-white',
  2048: 'bg-[#edc22e] text-white',
};
const SUPER_STYLE = 'bg-[#3c3a32] text-white';

function tileClass(value: number) {
  return TILE_STYLES[value] ?? SUPER_STYLE;
}

function tileFont(value: number) {
  if (value < 100) return 'text-3xl sm:text-4xl';
  if (value < 1000) return 'text-2xl sm:text-3xl';
  if (value < 10000) return 'text-xl sm:text-2xl';
  return 'text-lg sm:text-xl';
}

function Game2048({ onScore }: GameProps) {
  const {
    board, score, best, moves, won, over,
    move, reset, onTouchStart, onTouchEnd,
  } = useGame2048({
    onGameOver: ({ score, maxTile, moves, won, durationSec }) => {
      const result: GameResult = {
        score,
        durationSec,
        metadata: { maxTile, moves, won },
      };
      onScore(result);
    },
  });

  const cells = useMemo(() => board.flat().filter(v => v > 0), [board]);

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-[#776e65]">2048</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            合併相同數字，挑戰 2048！
          </p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg bg-[#bbada0] px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-[#eee4da]">分數</div>
            <div className="text-xl font-bold text-white tabular-nums">{score}</div>
          </div>
          <div className="rounded-lg bg-[#bbada0] px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-[#eee4da]">最佳</div>
            <div className="text-xl font-bold text-white tabular-nums">{best}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          方向鍵 / WASD 或滑動 · 已走 {moves} 步
        </span>
        <button
          onClick={reset}
          className="rounded-lg bg-[#8f7a66] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#7d6a58] active:scale-95"
        >
          新遊戲
        </button>
      </div>

      <div
        className="relative touch-none select-none rounded-lg bg-[#bbada0] p-2 sm:p-3"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="application"
        aria-label="2048 遊戲板"
      >
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {board.map((row, y) =>
            row.map((value, x) => (
              <div
                key={`${y}-${x}`}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-md font-bold transition-colors duration-75',
                  value === 0
                    ? 'bg-[#cdc1b4] text-transparent'
                    : cn(tileClass(value), tileFont(value))
                )}
              >
                {value === 0 ? '' : value}
              </div>
            ))
          )}
        </div>

        {(over || won) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-white/70 backdrop-blur-sm">
            <div className="text-3xl font-black text-[#776e65]">
              {over ? '遊戲結束！' : '🎉 達成 2048！'}
            </div>
            <div className="text-lg font-semibold text-[#776e65]">
              最終分數：{score.toLocaleString()}
            </div>
            {over && (
              <p className="text-sm text-[#776e65]">
                最大方塊 {Math.max(...cells, 0).toLocaleString()} · 共 {moves} 步
              </p>
            )}
            <button
              onClick={reset}
              className="mt-1 rounded-lg bg-[#8f7a66] px-5 py-2.5 font-bold text-white transition hover:bg-[#7d6a58] active:scale-95"
            >
              再玩一次
            </button>
            <p className="text-xs text-[#776e65]/80">分數已自動保存到排行榜</p>
          </div>
        )}
      </div>

      {/* On-screen controls for mouse / touch devices */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        <span />
        <PadButton label="↑" onPress={() => move('up')} />
        <span />
        <PadButton label="←" onPress={() => move('left')} />
        <PadButton label="↓" onPress={() => move('down')} />
        <PadButton label="→" onPress={() => move('right')} />
      </div>
    </div>
  );
}

function PadButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <button
      onClick={onPress}
      className="flex h-12 items-center justify-center rounded-lg bg-[#bbada0] text-xl font-bold text-white active:scale-95"
      aria-label={`移動 ${label}`}
    >
      {label}
    </button>
  );
}

/**
 * Server-side plausibility checks. 2048 scores are always a sum of merged
 * tiles, so they are non-negative and divisible by 4 (the smallest merge is
 * 2+2=4). Tiles are always powers of two.
 */
export const validate: GameValidator = (result) => {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }
  if (result.score % 4 !== 0) {
    return { ok: false, reason: 'Score must be a sum of tile merges' };
  }
  if (result.score > 20_000_000) {
    return { ok: false, reason: 'Score exceeds any possible game' };
  }

  const maxTile = result.metadata?.maxTile;
  if (typeof maxTile === 'number') {
    if (maxTile < 2 || maxTile > 131072) return { ok: false, reason: 'Impossible tile value' };
    if ((maxTile & (maxTile - 1)) !== 0) return { ok: false, reason: 'Tiles are powers of two' };
  }

  return { ok: true };
};

const G2048: GameAdapter = {
  id: '2048',
  name: '2048',
  description: '滑動合併相同數字，挑戰 2048 方塊',
  icon: '🔢',
  category: 'puzzle',
  Component: Game2048,
  validate,
};

export default G2048;