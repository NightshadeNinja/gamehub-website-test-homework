'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Difficulty,
  GameState,
  GameStatus,
  SnowballFightEndInfo,
} from './logic';
import {
  COUNTDOWN_DURATION,
  ARENA_SIZE,
  createInitialState,
  updatePlayerMovement,
  getAIInput,
  throwSnowball,
  digSnowball,
  updateSnowballs,
  checkSnowballCollisions,
  updatePlayerPhysics,
  updateSnowPiles,
  updateParticles,
  updateScreenShake,
  checkWinCondition,
  validateScore,
  calculateAccuracy,
} from './logic';

// 邏輯畫布尺寸
export const LOGICAL_W = ARENA_SIZE;
export const LOGICAL_H = ARENA_SIZE;

interface UseGameSnowballFightOptions {
  difficulty: Difficulty;
  onGameOver: (info: SnowballFightEndInfo) => void;
}

interface UseGameSnowballFightReturn {
  state: GameState;
  status: GameStatus;
  countdown: number;
  start: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onKeyUp: (e: React.KeyboardEvent) => void;
  onMouseDown: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseUp: () => void;
  onMouseMove: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onTouchStart: (e: React.TouchEvent<HTMLDivElement | HTMLCanvasElement>) => void;
  onTouchMove: (e: React.TouchEvent<HTMLDivElement | HTMLCanvasElement>) => void;
  onTouchEnd: () => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

export function useGameSnowballFight({
  difficulty,
  onGameOver,
}: UseGameSnowballFightOptions): UseGameSnowballFightReturn {
  const [status, setStatus] = useState<GameStatus>('idle');
  const [countdown, setCountdown] = useState(COUNTDOWN_DURATION);
  const [state, setState] = useState<GameState>(() => createInitialState(difficulty));

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const countdownRef = useRef<number | null>(null);
  const gameOverCalledRef = useRef(false);

  // 輸入狀態
  const inputRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    throw: false,
    dig: false,
    mouseAngle: 0,
  });

  // 統計追蹤
  const statsRef = useRef({
    playerThrows: 0,
    playerHits: 0,
    aiThrows: 0,
    aiHits: 0,
    startTime: 0,
  });

  // 重置遊戲
  const resetGame = useCallback(() => {
    setState(createInitialState(difficulty));
    setStatus('idle');
    setCountdown(COUNTDOWN_DURATION);
    gameOverCalledRef.current = false;
    statsRef.current = {
      playerThrows: 0,
      playerHits: 0,
      aiThrows: 0,
      aiHits: 0,
      startTime: 0,
    };
  }, [difficulty]);

  // 開始遊戲
  const start = useCallback(() => {
    if (countdownRef.current !== null) return; // 倒數中，忽略重複開始

    resetGame();
    setStatus('countdown');
    setCountdown(COUNTDOWN_DURATION);
    statsRef.current.startTime = performance.now();

    let currentCount = COUNTDOWN_DURATION;
    countdownRef.current = window.setInterval(() => {
      currentCount--;
      if (currentCount >= 0) {
        setCountdown(currentCount);
      } else {
        if (countdownRef.current) {
          clearInterval(countdownRef.current);
          countdownRef.current = null;
        }
        setStatus('playing');
      }
    }, 1000);
  }, [resetGame]);

  // 遊戲主循環
  const gameLoop = useCallback((timestamp: number) => {
    if (status !== 'playing') {
      animationRef.current = requestAnimationFrame(gameLoop);
      return;
    }

    const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 1 / 30); // 限制最大 dt
    lastTimeRef.current = timestamp;

    setState(prevState => {
      const newState = { ...prevState };

      // 更新時間
      newState.timeLeft = Math.max(0, newState.timeLeft - dt);

      // 玩家輸入處理
      const input = inputRef.current;

      // 更新玩家移動
      updatePlayerMovement(newState.player, input, dt, difficulty, false);

      // AI 輸入與移動
      const aiInput = getAIInput(
        newState.ai,
        newState.player,
        newState.snowballs,
        newState.snowPiles,
        dt,
        difficulty
      );
      updatePlayerMovement(newState.ai, aiInput, dt, difficulty, true);

      // AI 丟雪球
      if (aiInput.throwDir !== undefined && newState.ai.snowballs > 0 && newState.ai.throwCooldown <= 0) {
        const threw = throwSnowball(newState.ai, aiInput.throwDir, 'ai', newState);
        if (threw) statsRef.current.aiThrows++;
      }

      // 玩家丟雪球 (滑鼠點擊)
      if (input.throw && newState.player.snowballs > 0 && newState.player.throwCooldown <= 0) {
        const threw = throwSnowball(newState.player, input.mouseAngle, 'player', newState);
        if (threw) statsRef.current.playerThrows++;
        input.throw = false; // 單次觸發
      }

      // 玩家挖雪球
      if (input.dig) {
        digSnowball(newState.player, newState.snowPiles, dt, newState);
      } else {
        newState.player.isDigging = false;
        newState.player.digProgress = 0;
      }

      // AI 挖雪球
      if (aiInput.dig) {
        digSnowball(newState.ai, newState.snowPiles, dt, newState);
      } else {
        newState.ai.isDigging = false;
        newState.ai.digProgress = 0;
      }

      // 更新雪球物理
      updateSnowballs(newState.snowballs, dt, newState);

      // 檢查碰撞
      const collisions = checkSnowballCollisions(newState);
      if (collisions.playerHit) statsRef.current.aiHits++;
      if (collisions.aiHit) statsRef.current.playerHits++;

      // 更新玩家物理
      updatePlayerPhysics(newState.player, dt);
      updatePlayerPhysics(newState.ai, dt);

      // 更新雪堆
      updateSnowPiles(newState.snowPiles, dt);

      // 更新粒子
      updateParticles(newState.particles, dt);

      // 更新畫面震動
      updateScreenShake(newState, dt);

      // 檢查勝利條件
      const winCheck = checkWinCondition(newState);
      if (winCheck.gameOver || newState.timeLeft <= 0) {
        if (!gameOverCalledRef.current) {
          gameOverCalledRef.current = true;

          const durationSec = (performance.now() - statsRef.current.startTime) / 1000;
          const won = winCheck.winner === 'player' ||
            (winCheck.winner === null && newState.player.score > newState.ai.score) ||
            (winCheck.winner === 'draw' && newState.player.score >= newState.ai.score);

          const totalThrows = statsRef.current.playerThrows;
          const totalHits = statsRef.current.playerHits;

          const endInfo: SnowballFightEndInfo = {
            score: newState.player.score * 100 + (won ? 500 : 0) + Math.max(0, newState.player.health * 50),
            durationSec,
            playerScore: newState.player.score,
            aiScore: newState.ai.score,
            playerHits: statsRef.current.playerHits,
            aiHits: statsRef.current.aiHits,
            snowballsThrown: totalThrows,
            snowballsHit: totalHits,
            accuracy: calculateAccuracy(totalHits, totalThrows),
            difficulty,
            won,
          };

          // 驗證分數
          const validation = validateScore(endInfo);
          if (validation.ok) {
            onGameOver(endInfo);
          } else {
            console.warn('Score validation failed:', validation.reason);
            onGameOver({ ...endInfo, score: 0 });
          }
        }
        setStatus('over');
      }

      return newState;
    });

    animationRef.current = requestAnimationFrame(gameLoop);
  }, [status, difficulty, onGameOver]);

  // 啟動遊戲循環
  useEffect(() => {
    lastTimeRef.current = performance.now();
    animationRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [gameLoop]);

  // 鍵盤事件
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const input = inputRef.current;
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        input.up = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        input.down = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        input.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        input.right = true;
        break;
      case 'Space':
        e.preventDefault();
        if (status === 'idle' || status === 'over') {
          start();
        }
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        input.dig = true;
        break;
    }
  }, [status, start]);

  const onKeyUp = useCallback((e: React.KeyboardEvent) => {
    const input = inputRef.current;
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        input.up = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        input.down = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        input.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        input.dig = false;
        break;
    }
  }, []);

  // 滑鼠事件 - 瞄準和丟雪球
  const onMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();

    // 將滑鼠位置轉換為邏輯座標
    const logicalX = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const logicalY = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;

    // 計算從玩家到滑鼠的角度
    const player = state.player;
    const dx = logicalX - player.x;
    const dy = logicalY - player.y;
    inputRef.current.mouseAngle = Math.atan2(dy, dx);
  }, [state.player]);

  const onMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 0 && status === 'playing') { // 左鍵丟雪球
      inputRef.current.throw = true;
    }
  }, [status]);

  const onMouseUp = useCallback(() => {
    inputRef.current.throw = false;
  }, []);

  // 觸控事件
  const onTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement | HTMLCanvasElement>) => {
    e.preventDefault();
    if (e.touches.length === 1 && status === 'playing') {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const touch = e.touches[0];
      const logicalX = ((touch.clientX - rect.left) / rect.width) * LOGICAL_W;
      const logicalY = ((touch.clientY - rect.top) / rect.height) * LOGICAL_H;

      const player = state.player;
      const dx = logicalX - player.x;
      const dy = logicalY - player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // 如果點擊在玩家附近，視為挖雪球；否則丟雪球
      if (dist < 60) {
        inputRef.current.dig = true;
      } else {
        inputRef.current.mouseAngle = Math.atan2(dy, dx);
        inputRef.current.throw = true;
      }
    }
  }, [status, state.player]);

  const onTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement | HTMLCanvasElement>) => {
    e.preventDefault();
    if (e.touches.length === 1 && status === 'playing') {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const touch = e.touches[0];
      const logicalX = ((touch.clientX - rect.left) / rect.width) * LOGICAL_W;
      const logicalY = ((touch.clientY - rect.top) / rect.height) * LOGICAL_H;

      const player = state.player;
      const dx = logicalX - player.x;
      const dy = logicalY - player.y;
      inputRef.current.mouseAngle = Math.atan2(dy, dx);
    }
  }, [status, state.player]);

  const onTouchEnd = useCallback(() => {
    inputRef.current.throw = false;
    inputRef.current.dig = false;
  }, []);

  return {
    state,
    status,
    countdown,
    start,
    onKeyDown,
    onKeyUp,
    onMouseDown,
    onMouseUp,
    onMouseMove,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    canvasRef,
  };
}