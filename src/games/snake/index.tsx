'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import type { GameAdapter, GameProps, GameResult, GameValidator } from '../types';
import { useGameSnake, type GameSnakeEndInfo } from './useGameSnake';
import { isWin, COLS, ROWS } from './logic';

function GameSnake({ onScore }: GameProps) {
  const {
    state,
    status,
    start,
    pause,
    resume,
    reset,
    move,
    onTouchStart,
    onTouchEnd,
  } = useGameSnake({
    onGameOver: (info: GameSnakeEndInfo) => {
      const result: GameResult = {
        score: info.score,
        durationSec: info.durationSec,
        metadata: { apples: info.apples, length: info.length, won: info.won },
      };
      onScore(result);
    },
  });

  const { snake, food, score, apples } = state;

  const snakePositions = useMemo(
    () => new Set(snake.map((p) => `${p.x},${p.y}`)),
    [snake]
  );

  const isHead = (x: number, y: number) => snake[0]?.x === x && snake[0]?.y === y;
  const isFood = (x: number, y: number) => food.x === x && food.y === y;

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-green-700">貪吃蛇</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            經典貪吃蛇，吃蘋果變長，速度越來越快
          </p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg bg-green-100 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-green-700">分數</div>
            <div className="text-xl font-bold text-green-700 tabular-nums">{score}</div>
          </div>
          <div className="rounded-lg bg-green-100 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-green-700">蘋果</div>
            <div className="text-xl font-bold text-green-700 tabular-nums">{apples}</div>
          </div>
          <div className="rounded-lg bg-green-100 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-green-700">長度</div>
            <div className="text-xl font-bold text-green-700 tabular-nums">{snake.length}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          方向鍵 / WASD 或滑動 · 空白鍵暫停/開始
        </span>
        <div className="flex gap-2">
          <button
            onClick={
              status === 'running'
                ? pause
                : status === 'paused'
                ? resume
                : status === 'over'
                ? reset
                : start
            }
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-green-700 active:scale-95"
          >
            {status === 'running' ? '暫停' : status === 'paused' ? '繼續' : status === 'over' ? '再玩一次' : '開始'}
          </button>
          <button
            onClick={reset}
            className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-300 active:scale-95"
          >
            重新開始
          </button>
        </div>
      </div>

      <div
        className="relative touch-none select-none rounded-lg bg-gray-100 p-1"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="application"
        aria-label="貪吃蛇遊戲板"
      >
        <div
          className="grid gap-0.5"
          style={{
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gridTemplateRows: `repeat(${ROWS}, 1fr)`,
            width: '100%',
            aspectRatio: '1 / 1',
          }}
        >
          {[...Array(ROWS)].map((_, y) =>
            [...Array(COLS)].map((_, x) => (
              <div
                key={`${y}-${x}`}
                className={cn(
                  'rounded transition-colors duration-75',
                  isHead(x, y)
                    ? 'bg-green-700'
                    : snakePositions.has(`${x},${y}`)
                    ? 'bg-green-500'
                    : isFood(x, y)
                    ? 'bg-red-500 animate-pulse'
                    : (x + y) % 2 === 0
                    ? 'bg-gray-200'
                    : 'bg-gray-100'
                )}
              />
            ))
          )}
        </div>

        {(status === 'idle' || status === 'over') && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-white/80 backdrop-blur-sm">
            {status === 'idle' ? (
              <>
                <div className="text-3xl font-black text-green-700">貪吃蛇</div>
                <div className="text-lg font-semibold text-green-700">
                  按空白鍵或按開始
                </div>
              </>
            ) : (
              <>
                <div className="text-3xl font-black text-green-700">
                  {state.over && isWin(state) ? '🎉 完美通關！' : '遊戲結束！'}
                </div>
                <div className="text-lg font-semibold text-green-700">
                  最終分數：{score.toLocaleString()}
                </div>
                <div className="text-sm text-green-700">
                  吃到蘋果：{apples} · 蛇長：{snake.length}
                </div>
                <button
                  onClick={reset}
                  className="mt-1 rounded-lg bg-green-600 px-5 py-2.5 font-bold text-white transition hover:bg-green-700 active:scale-95"
                >
                  再玩一次
                </button>
                <p className="text-xs text-green-700/80">分數已自動保存到排行榜</p>
              </>
            )}
          </div>
        )}

        {/* On-screen controls for mobile */}
        <div className="grid grid-cols-3 gap-1 sm:hidden mt-3">
          <span />
          <button
            onClick={() => move('up')}
            className="flex h-12 items-center justify-center rounded-lg bg-green-200 text-xl font-bold text-green-700 active:scale-95"
            aria-label="向上"
          >
            ↑
          </button>
          <span />
          <button
            onClick={() => move('left')}
            className="flex h-12 items-center justify-center rounded-lg bg-green-200 text-xl font-bold text-green-700 active:scale-95"
            aria-label="向左"
          >
            ←
          </button>
          <button
            onClick={() => move('down')}
            className="flex h-12 items-center justify-center rounded-lg bg-green-200 text-xl font-bold text-green-700 active:scale-95"
            aria-label="向下"
          >
            ↓
          </button>
          <button
            onClick={() => move('right')}
            className="flex h-12 items-center justify-center rounded-lg bg-green-200 text-xl font-bold text-green-700 active:scale-95"
            aria-label="向右"
          >
            →
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Server-side plausibility checks. Snake scores are 10 per apple, max 40000
 * (400 cells × 10). Apples * 10 should equal score.
 */
export const validate: GameValidator = (result) => {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }
  if (result.score % 10 !== 0) {
    return { ok: false, reason: 'Score must be a multiple of 10' };
  }
  if (result.score > 40000) {
    return { ok: false, reason: 'Score exceeds maximum possible (400 cells × 10)' };
  }

  const apples = result.metadata?.apples;
  if (typeof apples === 'number') {
    if (apples < 0 || apples > 400) return { ok: false, reason: 'Impossible apple count' };
    if (apples * 10 !== result.score) {
      return { ok: false, reason: 'Score must equal apples × 10' };
    }
  }

  return { ok: true };
};

const GSnake: GameAdapter = {
  id: 'snake',
  name: '貪吃蛇',
  description: '經典貪吃蛇，吃蘋果變長，速度越來越快',
  icon: '🐍',
  category: 'arcade',
  Component: GameSnake,
  validate,
};

export default GSnake;