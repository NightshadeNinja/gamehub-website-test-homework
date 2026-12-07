'use client';

import { useEffect, useState } from 'react';
import type { GameAdapter, GameProps, GameResult, GameValidator } from '../types';
import { useGameAimTrainer } from './useGameAimTrainer';
import type { Difficulty, GameState, Target, AimTrainerEndInfo } from './logic';
import {
  DIFFICULTY_CONFIG,
  LOGICAL_W,
  LOGICAL_H,
  DIFFICULTY_NAMES,
} from './logic';

/** Canvas 繪製器 - 獨立於 React 渲染循環，確保 60fps 流暢 */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  gameState: GameState,
  status: 'idle' | 'countdown' | 'playing' | 'over',
  countdown: number,
  logicalW: number,
  logicalH: number
) {
  const { target, score, hits, misses } = gameState;

  // Clear
  ctx.clearRect(0, 0, logicalW, logicalH);

  // 背景網格
  drawGrid(ctx, logicalW, logicalH);

  // 目標
  if (target && !target.clicked) {
    drawTarget(ctx, target);
  }

  // 倒數覆蓋層
  if (status === 'countdown') {
    drawCountdown(ctx, countdown, logicalW, logicalH);
  }

  // 遊戲結束覆蓋層
  if (status === 'over') {
    drawGameOver(ctx, score, hits, misses, accuracy, avgReaction, logicalW, logicalH);
  }
}

let accuracy = 0;
let avgReaction = 0;

function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const gridSize = 40;
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.3)';
  ctx.lineWidth = 1;

  for (let x = 0; x <= w; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawTarget(ctx: CanvasRenderingContext2D, target: Target) {
  const { x, y, radius, maxRadius, color } = target;

  // 外圈脈動環
  const pulse = (1 + Math.sin(performance.now() / 200) * 0.15);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.arc(x, y, maxRadius * pulse, 0, Math.PI * 2);
  ctx.stroke();

  // 縮小進度環
  const progress = radius / maxRadius;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(x, y, maxRadius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ctx.stroke();

  // 主目標圓
  const gradient = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, darkenColor(color, 0.4));
  ctx.fillStyle = gradient;
  ctx.globalAlpha = 1;
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 內部亮點
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.25, y - radius * 0.25, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();

  // 十字準星 (中心)
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const crossSize = radius * 0.4;
  ctx.beginPath();
  ctx.moveTo(x - crossSize, y);
  ctx.lineTo(x + crossSize, y);
  ctx.moveTo(x, y - crossSize);
  ctx.lineTo(x, y + crossSize);
  ctx.stroke();
}

function darkenColor(hex: string, amount: number): string {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((num >> 16) & 255) * (1 - amount));
  const g = Math.max(0, ((num >> 8) & 255) * (1 - amount));
  const b = Math.max(0, (num & 255) * (1 - amount));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function drawCountdown(ctx: CanvasRenderingContext2D, countdown: number, w: number, h: number) {
  // 半透明遮罩
  ctx.fillStyle = 'rgba(10, 15, 26, 0.95)';
  ctx.fillRect(0, 0, w, h);

  // 數字
  ctx.font = 'bold 120px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#22d3ee';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(34, 211, 238, 0.4)';
  ctx.shadowBlur = 60;

  const text = countdown > 0 ? countdown.toString() : '開始!';
  ctx.fillText(text, w / 2, h / 2 - 20);

  ctx.shadowBlur = 0;
  ctx.font = '24px Inter, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('準備開始', w / 2, h / 2 + 60);
}

function drawGameOver(
  ctx: CanvasRenderingContext2D,
  score: number,
  hits: number,
  misses: number,
  accuracy: number,
  avgReaction: number,
  w: number,
  h: number
) {
  // 半透明遮罩
  ctx.fillStyle = 'rgba(10, 15, 26, 0.95)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 標題
  ctx.font = 'bold 48px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#f1f5f9';
  ctx.fillText('時間到!', w / 2, h / 2 - 140);

  // 最終分數
  ctx.font = 'bold 80px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(score.toLocaleString(), w / 2, h / 2 - 40);

  // 統計資訊
  ctx.font = '16px Inter, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`命中: ${hits}  |  失誤: ${misses}  |  準確率: ${accuracy.toFixed(1)}%  |  平均反應: ${Math.round(avgReaction)}ms`, w / 2, h / 2 + 60);
}

function GameAimTrainer({ onScore }: GameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [playerName, setPlayerName] = useState('');
  const [showNameInput, setShowNameInput] = useState(true);

  const {
    state,
    status,
    countdown,
    start,
    onClick,
    canvasRef,
  } = useGameAimTrainer({
    difficulty,
    playerName: playerName || '玩家',
    onGameOver: (info: AimTrainerEndInfo) => {
      const result: GameResult = {
        score: info.score,
        durationSec: info.durationSec,
        metadata: {
          hits: info.hits,
          misses: info.misses,
          accuracy: info.accuracy,
          avgReaction: info.avgReaction,
          maxCombo: info.maxCombo,
          difficulty,
        },
      };
      onScore(result);
      accuracy = info.accuracy;
      avgReaction = info.avgReaction;
    },
  });

  // Canvas 繪製
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      drawFrame(ctx, state, status, countdown, LOGICAL_W, LOGICAL_H);
      if (status !== 'over') {
        requestAnimationFrame(render);
      }
    };
    render();
  }, [state, status, countdown, canvasRef]);

  // 鍵盤支援
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (status === 'idle') start();
        else if (status === 'over') start();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, start]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    onClick(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.touches.length === 1) {
      onClick(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  // 格式化時間顯示
  const formatTime = (seconds: number) => {
    return seconds.toFixed(1);
  };

  // 狀態顯示文字
  const getStatusText = () => {
    switch (status) {
      case 'idle': return '按空白鍵或按下方按鈕開始';
      case 'countdown': return `準備開始... ${countdown > 0 ? countdown : '開始!'}`;
      case 'playing': return `剩餘時間: ${formatTime(state.timeLeft)}s`;
      case 'over': return '遊戲結束!';
      default: return '';
    }
  };

  // 按鈕文字
  const getButtonText = () => {
    if (showNameInput) return '設定名稱並開始';
    switch (status) {
      case 'idle': return '開始遊戲';
      case 'countdown': return '遊戲中...';
      case 'playing': return '重新開始';
      case 'over': return '再玩一次';
      default: return '開始';
    }
  };

  const handleStart = () => {
    if (showNameInput) {
      if (!playerName.trim()) return;
      setShowNameInput(false);
      start();
    } else {
      start();
    }
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-cyan-600 dark:text-cyan-400">瞄準測試</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            30 秒挑戰你的反應與精準度 · 目標會隨時間縮小
          </p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg bg-cyan-100 dark:bg-cyan-900/30 px-3 py-2 text-center min-w-[80px]">
            <div className="text-[10px] font-bold uppercase text-cyan-700 dark:text-cyan-300">時間</div>
            <div className="text-xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums font-mono">
              {formatTime(state.timeLeft)}s
            </div>
          </div>
          <div className="rounded-lg bg-cyan-100 dark:bg-cyan-900/30 px-3 py-2 text-center min-w-[80px]">
            <div className="text-[10px] font-bold uppercase text-cyan-700 dark:text-cyan-300">分數</div>
            <div className="text-xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {state.score.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-cyan-100 dark:bg-cyan-900/30 px-3 py-2 text-center min-w-[80px]">
            <div className="text-[10px] font-bold uppercase text-cyan-700 dark:text-cyan-300">連擊</div>
            <div className="text-xl font-bold text-green-700 dark:text-green-300 tabular-nums">
              {state.combo}
            </div>
          </div>
        </div>
      </div>

      {/* Difficulty Selector */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          難度：
        </span>
        <div className="flex gap-2" role="radiogroup" aria-label="選擇難度">
          {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
            <button
              key={d}
              onClick={() => setDifficulty(d)}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition-all duration-150 min-w-[80px] ${
                difficulty === d
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/30'
              }`}
              role="radio"
              aria-checked={difficulty === d}
            >
              {DIFFICULTY_NAMES[d]}
            </button>
          ))}
        </div>
      </div>

      {/* Player Name Input / Game Status */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {showNameInput ? (
          <div className="flex items-center gap-2 flex-1">
            <label htmlFor="playerName" className="text-sm text-muted-foreground whitespace-nowrap">
              玩家名稱：
            </label>
            <input
              id="playerName"
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.slice(0, 10))}
              maxLength={10}
              placeholder="最多 10 字"
              className="flex-1 max-w-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              autoFocus
            />
          </div>
        ) : (
          <span className="text-sm text-muted-foreground font-mono">
            {getStatusText()}
          </span>
        )}
        <button
          onClick={handleStart}
          disabled={showNameInput && !playerName.trim()}
          className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-cyan-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {getButtonText()}
        </button>
      </div>

      {/* Game Canvas Area */}
      <div
        className="relative touch-none select-none rounded-lg bg-gray-900/50"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        role="application"
        aria-label="瞄準測試遊戲畫面"
        style={{ aspectRatio: '4 / 3', width: '100%' }}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full rounded-lg"
          width={LOGICAL_W}
          height={LOGICAL_H}
          onClick={handleCanvasClick}
        />

        {/* Touch indicator for mobile */}
        {status === 'playing' && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-cyan-300/80 pointer-events-none animate-pulse">
            點擊或觸控目標中心
          </div>
        )}
      </div>

      {/* Mobile on-screen hint */}
      <div className="sm:hidden text-center text-xs text-muted-foreground py-2">
        觸控螢幕點擊目標 · 目標會隨時間縮小 · 連擊有額外加分
      </div>
    </div>
  );
}

/**
 * 伺服器端分數驗證
 */
export const validate: GameValidator = (result) => {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }

  const metadata = result.metadata || {};
  const hits = metadata.hits as number;
  const misses = metadata.misses as number;
  const accuracy = metadata.accuracy as number;
  const avgReaction = metadata.avgReaction as number;
  const maxCombo = metadata.maxCombo as number;
  const difficulty = metadata.difficulty as Difficulty;

  // 基本檢查
  if (typeof hits !== 'number' || hits < 0) {
    return { ok: false, reason: 'Invalid hits' };
  }
  if (typeof misses !== 'number' || misses < 0) {
    return { ok: false, reason: 'Invalid misses' };
  }
  if (typeof accuracy !== 'number' || accuracy < 0 || accuracy > 100) {
    return { ok: false, reason: 'Invalid accuracy' };
  }
  if (typeof avgReaction !== 'number' || avgReaction < 50 || avgReaction > 3000) {
    return { ok: false, reason: 'Impossible average reaction time' };
  }
  if (typeof maxCombo !== 'number' || maxCombo < 0 || maxCombo > hits) {
    return { ok: false, reason: 'Max combo cannot exceed total hits' };
  }
  if (!difficulty || !DIFFICULTY_CONFIG[difficulty]) {
    return { ok: false, reason: 'Invalid difficulty' };
  }

  // 驗證準確率與命中/失誤一致
  const total = hits + misses;
  if (total > 0) {
    const expectedAccuracy = (hits / total) * 100;
    if (Math.abs(accuracy - expectedAccuracy) > 0.5) {
      return { ok: false, reason: 'Accuracy does not match hits/misses' };
    }
  }

  // 粗略上限檢查
  const maxPossibleScore = 30 * 3 * 2000; // ~180000
  if (result.score > maxPossibleScore) {
    return { ok: false, reason: 'Score exceeds plausible maximum' };
  }

  return { ok: true };
};

const GAimTrainer: GameAdapter = {
  id: 'aim-trainer',
  name: '瞄準測試',
  description: '30 秒點擊縮小目標，挑戰反應速度與精準度',
  icon: '🎯',
  category: 'reflex',
  Component: GameAimTrainer,
  validate,
};

export default GAimTrainer;