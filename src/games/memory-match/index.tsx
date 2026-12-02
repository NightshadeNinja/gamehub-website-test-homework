'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { GameAdapter, GameProps, GameResult, GameValidator } from '../types';
import { useGameMemoryMatch, type GameMemoryEndInfo } from './useGameMemoryMatch';
import { PAIRS, type Card } from './logic';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function GameMemoryMatch({ onScore }: GameProps) {
  const [finalScore, setFinalScore] = useState<number | null>(null);

  const { cards, flips, matches, start, reset, onCardClick, status } = useGameMemoryMatch({
    onGameOver: (info: GameMemoryEndInfo) => {
      setFinalScore(info.score);
      const result: GameResult = {
        score: info.score,
        durationSec: info.durationSec,
        metadata: { flips: info.flips, pairs: info.pairs },
      };
      onScore(result);
    },
  });

  // Display-only timer. The hook keeps its own ref-based counter for scoring;
  // this interval only drives the on-screen clock. Reset to 0 when idle so a
  // new round starts the clock clean.
  const [localElapsed, setLocalElapsed] = useState(0);
  useEffect(() => {
    if (status !== 'running') {
      setLocalElapsed(0);
      return;
    }
    const interval = setInterval(() => setLocalElapsed((e) => e + 1), 1000);
    return () => clearInterval(interval);
  }, [status]);

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-purple-700">記憶翻牌</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            翻開卡牌找出配對，翻越少越快分數越高
          </p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg bg-purple-100 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-purple-700">翻開次數</div>
            <div className="text-xl font-bold text-purple-700 tabular-nums">{flips}</div>
          </div>
          <div className="rounded-lg bg-purple-100 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-purple-700">已配對</div>
            <div className="text-xl font-bold text-purple-700 tabular-nums">
              {matches} / {PAIRS}
            </div>
          </div>
          <div className="rounded-lg bg-purple-100 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-purple-700">時間</div>
            <div className="text-xl font-bold text-purple-700 font-mono tabular-nums">
              {formatTime(localElapsed)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          點擊卡牌翻開 · 找出所有 {PAIRS} 組配對
        </span>
        {status === 'idle' ? (
          <button
            onClick={start}
            className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-purple-700 active:scale-95"
          >
            開始遊戲
          </button>
        ) : (
          <button
            onClick={reset}
            className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-300 active:scale-95"
          >
            重新開始
          </button>
        )}
      </div>

      <div
        className="relative touch-none select-none rounded-lg bg-gray-100 p-2"
        role="application"
        aria-label="記憶翻牌遊戲板"
      >
        <div
          className="grid gap-2"
          style={{
            gridTemplateColumns: 'repeat(4, 1fr)',
            gridTemplateRows: 'repeat(4, 1fr)',
            width: '100%',
            aspectRatio: '1 / 1',
          }}
        >
          {cards.map((card) => (
            <CardButton
              key={card.id}
              card={card}
              onClick={() => onCardClick(card.id)}
              disabled={status !== 'running' || card.status !== 'hidden'}
            />
          ))}
        </div>

        {(status === 'idle' || status === 'over') && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-white/80 backdrop-blur-sm">
            {status === 'idle' ? (
              <>
                <div className="text-3xl font-black text-purple-700">記憶翻牌</div>
                <div className="text-lg font-semibold text-purple-700">
                  按下方按鈕開始遊戲
                </div>
                <button
                  onClick={start}
                  className="mt-2 rounded-lg bg-purple-600 px-5 py-2.5 font-bold text-white transition hover:bg-purple-700 active:scale-95"
                >
                  開始遊戲
                </button>
              </>
            ) : (
              <>
                <div className="text-3xl font-black text-purple-700">🎉 全部配對完成！</div>
                <div className="text-lg font-semibold text-purple-700">
                  最終分數：{finalScore?.toLocaleString() ?? 0}
                </div>
                <div className="text-sm text-purple-700">
                  翻開次數：{flips} · 用時：{formatTime(localElapsed)}
                </div>
                <button
                  onClick={reset}
                  className="mt-1 rounded-lg bg-purple-600 px-5 py-2.5 font-bold text-white transition hover:bg-purple-700 active:scale-95"
                >
                  再玩一次
                </button>
                <p className="text-xs text-purple-700/80">分數已自動保存到排行榜</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface CardButtonProps {
  card: Card;
  onClick: () => void;
  disabled: boolean;
}

/**
 * A flip card. Tailwind 4.0 has no 3D-transform utilities (4.1 adds them),
 * so the flip is done with inline styles to stay version-independent.
 */
function CardButton({ card, onClick, disabled }: CardButtonProps) {
  const isRevealed = card.status !== 'hidden';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={
        card.status === 'matched'
          ? '已配對'
          : card.status === 'flipped'
            ? card.value
            : '隱藏卡牌'
      }
      className={cn(
        'relative h-full w-full cursor-pointer',
        disabled && 'cursor-not-allowed'
      )}
      style={{ perspective: '600px' }}
    >
      <div
        className="relative h-full w-full transition-transform duration-300"
        style={{
          transformStyle: 'preserve-3d',
          transform: isRevealed ? 'rotateY(180deg)' : undefined,
        }}
      >
        {/* Back face (hidden card) */}
        <div
          className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-purple-700 bg-purple-600 text-3xl text-white"
          style={{ backfaceVisibility: 'hidden' }}
        >
          ?
        </div>
        {/* Front face (emoji) */}
        <div
          className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-purple-200 bg-white text-4xl"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          {card.value}
        </div>
      </div>
      {/* Subtle fade so matched cards read as "done" without leaving the grid */}
      {card.status === 'matched' && (
        <div className="pointer-events-none absolute inset-0 rounded-lg bg-white/60" />
      )}
    </button>
  );
}

/**
 * Server-side plausibility checks.
 * Score formula: max(1000 - (flips - PAIRS) * 25 - elapsedSec * 5, 100)
 * - flips >= PAIRS (at least one flip per pair)
 * - score between 100 and 1000 inclusive
 */
export const validate: GameValidator = (result) => {
  if (!Number.isInteger(result.score) || result.score < 100 || result.score > 1000) {
    return { ok: false, reason: 'Score must be an integer between 100 and 1000' };
  }

  const flips = result.metadata?.flips;
  if (typeof flips === 'number') {
    if (flips < PAIRS || flips > 100) {
      return { ok: false, reason: `Flips must be between ${PAIRS} and 100` };
    }
  }

  const pairs = result.metadata?.pairs;
  if (typeof pairs === 'number' && pairs !== PAIRS) {
    return { ok: false, reason: `Pairs must be ${PAIRS}` };
  }

  return { ok: true };
};

const GMemoryMatch: GameAdapter = {
  id: 'memory-match',
  name: '記憶翻牌',
  description: '翻開卡牌找出配對，翻越少越快分數越高',
  icon: '🧠',
  category: 'card',
  Component: GameMemoryMatch,
  validate,
};

export default GMemoryMatch;
