'use client';

import { useEffect, useRef } from 'react';
import type { GameAdapter, GameProps, GameResult, GameValidator } from '../types';
import { useGameRacing } from './useGameRacing';
import { CONFIG, type RacingEndInfo } from './logic';

/** Canvas 繪製器 - 獨立於 React 渲染循環，確保 60fps 流暢 */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  state: ReturnType<typeof useGameRacing> extends { state: infer S } ? S : never,
  _status: ReturnType<typeof useGameRacing> extends { status: infer S } ? S : never
) {
  const { player, obstacles, roadLineOffset } = state;
  const { LOGICAL_W, LOGICAL_H, ROAD_LEFT, ROAD_RIGHT, LANE_COUNT, LANE_WIDTH, LINE_H, LINE_GAP, PLAYER_W, PLAYER_H } = CONFIG;

  // Clear
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  // 1. Grass (side areas)
  ctx.fillStyle = '#0a2a12';
  ctx.fillRect(0, 0, ROAD_LEFT, LOGICAL_H);
  ctx.fillRect(ROAD_RIGHT, 0, LOGICAL_W - ROAD_RIGHT, LOGICAL_H);

  // 2. Road
  ctx.fillStyle = '#1f2428';
  ctx.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, LOGICAL_H);

  // 3. Road edges (white lines)
  ctx.strokeStyle = '#e6edf3';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ROAD_LEFT, 0);
  ctx.lineTo(ROAD_LEFT, LOGICAL_H);
  ctx.moveTo(ROAD_RIGHT, 0);
  ctx.lineTo(ROAD_RIGHT, LOGICAL_H);
  ctx.stroke();

  // 4. Lane divider lines (dashed)
  ctx.strokeStyle = '#3d444d';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  const lineCycle = LINE_H + LINE_GAP;
  const startY = -(roadLineOffset % lineCycle) - LINE_H;

  for (let i = 1; i < LANE_COUNT; i++) {
    const x = ROAD_LEFT + LANE_WIDTH * i;
    ctx.beginPath();
    for (let y = startY; y < LOGICAL_H + LINE_H; y += lineCycle) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + LINE_H);
    }
    ctx.stroke();
  }

  // 5. Obstacles
  for (const obs of obstacles) {
    drawCar(ctx, obs.x, obs.y, obs.w, obs.h, obs.color, false);
  }

  // 6. Player car
  drawCar(ctx, player.x, player.y, PLAYER_W, PLAYER_H, player.color, true);
}

/** 繪製車輛 (簡單幾何圖形，無圖片依賴) */
function drawCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  color: string,
  isPlayer: boolean
) {
  const halfW = w / 2;
  const halfH = h / 2;
  const x = cx - halfW;
  const y = cy - halfH;
  const r = Math.min(w, h) * 0.12;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 3, y + 4, w, h, r);
  ctx.fill();

  // Body
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();

  // Window
  const winInset = w * 0.18;
  const winH = h * 0.35;
  const winY = y + h * 0.18;
  ctx.fillStyle = isPlayer ? 'rgba(88,166,255,0.3)' : 'rgba(255,255,255,0.15)';
  roundRect(ctx, x + winInset, winY, w - winInset * 2, winH, r * 0.6);
  ctx.fill();

  // Headlights (top)
  const lightW = w * 0.22;
  const lightH = h * 0.08;
  ctx.fillStyle = '#fff';
  roundRect(ctx, cx - lightW / 2, y + 4, lightW, lightH, 3);
  ctx.fill();

  // Taillights (bottom)
  ctx.fillStyle = '#ff3333';
  roundRect(ctx, cx - lightW / 2, y + h - lightH - 4, lightW, lightH, 3);
  ctx.fill();

  // Player indicator (top center dot)
  if (isPlayer) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx, y + h * 0.12, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 圓角矩形路徑 */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function GameRacing({ onScore }: GameProps) {
  const {
    state,
    status,
    start,
    move,
    onTouchStart,
    onTouchEnd,
  } = useGameRacing({
    onGameOver: (info: RacingEndInfo) => {
      const result: GameResult = {
        score: info.score,
        durationSec: info.durationSec,
        metadata: {
          distance: Math.round(info.distance),
          maxSpeed: Math.round(info.maxSpeed * 10) / 10,
        },
      };
      onScore(result);
    },
  });

  const { score, speedMultiplier, distance } = state;
  const isRunning = status === 'running';
  const isOver = status === 'over';

  // Canvas ref for rendering
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 繪製畫面：遊戲邏輯每 tick 更新 state → React 重渲染 → 此 effect 重繪 canvas
  // (邏輯更新頻率 = rAF 60fps，畫面因此同步刷新，無需額外的渲染迴圈)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawFrame(ctx, state, status);
  }, [state, status]);

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-blue-600 dark:text-blue-400">極速賽車</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            俯視角直向捲動 · 閃避障礙車 · 挑戰極限速度
          </p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg bg-blue-100 dark:bg-blue-900/30 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">分數</div>
            <div className="text-xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">{score.toLocaleString()}</div>
          </div>
          <div className="rounded-lg bg-blue-100 dark:bg-blue-900/30 px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">速度</div>
            <div className="text-xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">{speedMultiplier.toFixed(1)}×</div>
          </div>
        </div>
      </div>

      {/* Controls hint */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          ← / → 或 A / D 換道 · 空白鍵開始/重來 · 手機可滑動或按下方按鈕
        </span>
        <div className="flex gap-2">
          <button
            onClick={start}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700 active:scale-95"
          >
            {isRunning ? '重新開始' : isOver ? '再玩一次' : '開始遊戲'}
          </button>
        </div>
      </div>

      {/* Game Canvas Area */}
      <div
        className="relative touch-none select-none rounded-lg bg-gray-900/50"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="application"
        aria-label="極速賽車遊戲畫面"
        style={{ aspectRatio: '9 / 16', width: '100%' }}
      >
        {/* Main rendering canvas */}
        <canvas
          ref={canvasRef}
          className="w-full h-full rounded-lg"
          width={CONFIG.LOGICAL_W}
          height={CONFIG.LOGICAL_H}
        />

        {/* Overlay: Start / Game Over */}
        {(status === 'idle' || isOver) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-lg bg-black/70 backdrop-blur-sm p-6 text-center">
            {status === 'idle' ? (
              <>
                <div className="text-3xl font-black text-blue-400">極速賽車</div>
                <div className="text-lg font-semibold text-blue-300">
                  按空白鍵或按下方按鈕開始
                </div>
                <div className="text-sm text-blue-300/80 mt-2">
                  左右鍵換道 · 閃避障礙車 · 速度會越來越快
                </div>
              </>
            ) : (
              <>
                <div className="text-3xl font-black text-red-400">遊戲結束！</div>
                <div className="text-4xl font-black text-blue-400 tabular-nums">
                  {score.toLocaleString()} <span className="text-xl font-normal text-blue-300/80">分</span>
                </div>
                <div className="text-sm text-blue-300/80">
                  行駛距離：{Math.round(distance).toLocaleString()} · 最高速度：{speedMultiplier.toFixed(1)}×
                </div>
                <button
                  onClick={start}
                  className="mt-2 rounded-lg bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-700 active:scale-95"
                >
                  再玩一次
                </button>
                <p className="text-xs text-blue-300/60">分數已自動保存到排行榜</p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Mobile on-screen controls (sm 以下顯示) */}
      <div className="grid grid-cols-2 gap-3 sm:hidden">
        <button
          onClick={() => move(-1)}
          className="flex h-14 items-center justify-center rounded-lg bg-blue-200 dark:bg-blue-800 text-2xl font-bold text-blue-700 dark:text-blue-200 active:scale-95"
          aria-label="向左換道"
        >
          ←
        </button>
        <button
          onClick={() => move(1)}
          className="flex h-14 items-center justify-center rounded-lg bg-blue-200 dark:bg-blue-800 text-2xl font-bold text-blue-700 dark:text-blue-200 active:scale-95"
          aria-label="向右換道"
        >
          →
        </button>
      </div>
    </div>
  );
}

/**
 * Server-side plausibility checks.
 * Racing score = distance * 0.1 + dodge bonuses (50 each).
 * Distance max ~ 640px * time, speed increases over time.
 */
export const validateRacing: GameValidator = (result) => {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }
  // Very loose upper bound: 10 min game at max speed ~ 640/0.1 * 600 = 3,840,000 + dodges
  if (result.score > 5000000) {
    return { ok: false, reason: 'Score exceeds plausible maximum' };
  }

  const distance = result.metadata?.distance;
  if (typeof distance === 'number') {
    if (distance < 0 || distance > 2000000) {
      return { ok: false, reason: 'Impossible distance' };
    }
    const minScoreFromDistance = Math.floor(distance * CONFIG.DISTANCE_SCORE_MULT);
    if (result.score < minScoreFromDistance) {
      return { ok: false, reason: 'Score lower than distance-only minimum' };
    }
  }

  const maxSpeed = result.metadata?.maxSpeed;
  if (typeof maxSpeed === 'number') {
    if (maxSpeed < CONFIG.BASE_SPEED || maxSpeed > CONFIG.MAX_SPEED + 1) {
      return { ok: false, reason: 'Impossible max speed' };
    }
  }

  return { ok: true };
};

const GRacing: GameAdapter = {
  id: 'racing',
  name: '極速賽車',
  description: '俯視角直向捲動賽道，閃避障礙車，挑戰極限速度',
  icon: '🏎️',
  category: 'arcade',
  Component: GameRacing,
  validate: validateRacing,
};

export default GRacing;