'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Difficulty, GameState, AimTrainerEndInfo } from './logic';
import {
  GAME_DURATION,
  COUNTDOWN_DURATION,
  DIFFICULTY_CONFIG,
  LOGICAL_W,
  LOGICAL_H,
  spawnTarget,
  updateTarget,
  checkHit,
  calculateHitScore,
  calculateAccuracy,
  calculateAvgReaction,
} from './logic';

export interface UseGameAimTrainerOptions {
  difficulty: Difficulty;
  playerName: string;
  onGameOver: (info: AimTrainerEndInfo) => void;
}

export interface UseGameAimTrainerReturn {
  state: GameState;
  status: 'idle' | 'countdown' | 'playing' | 'over';
  countdown: number;
  start: () => void;
  onClick: (clientX: number, clientY: number) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

export function useGameAimTrainer({
  difficulty,
  playerName: _playerName,
  onGameOver,
}: UseGameAimTrainerOptions): UseGameAimTrainerReturn {
  const [status, setStatus] = useState<'idle' | 'countdown' | 'playing' | 'over'>('idle');
  const [countdown, setCountdown] = useState<number>(COUNTDOWN_DURATION);
  const [state, setState] = useState<GameState>({
    timeLeft: GAME_DURATION,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hits: 0,
    misses: 0,
    reactionTimes: [],
    target: null,
    targetSpawnTime: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const countdownRef = useRef<number>(COUNTDOWN_DURATION);
  const countdownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 保持最新回呼與難度，避免遊戲迴圈閉包過期
  const onGameOverRef = useRef(onGameOver);
  onGameOverRef.current = onGameOver;
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const statusRef = useRef(status);
  statusRef.current = status;

  // 重置遊戲狀態
  const resetState = useCallback(() => {
    setState({
      timeLeft: GAME_DURATION,
      score: 0,
      combo: 0,
      maxCombo: 0,
      hits: 0,
      misses: 0,
      reactionTimes: [],
      target: null,
      targetSpawnTime: 0,
    });
    setStatus('idle');
    if (animationIdRef.current) {
      cancelAnimationFrame(animationIdRef.current);
      animationIdRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  // 遊戲結束
  const gameOver = useCallback(() => {
    setStatus('over');
    if (animationIdRef.current) {
      cancelAnimationFrame(animationIdRef.current);
      animationIdRef.current = null;
    }

    // 從最新 state 取得最終數據
    setState(prev => {
      const accuracy = calculateAccuracy(prev.hits, prev.misses);
      const avgReaction = calculateAvgReaction(prev.reactionTimes);

      const info: AimTrainerEndInfo = {
        score: prev.score,
        durationSec: GAME_DURATION,
        hits: prev.hits,
        misses: prev.misses,
        accuracy,
        avgReaction,
        maxCombo: prev.maxCombo,
      };

      // 非同步呼叫 onGameOver，避免阻塞渲染
      setTimeout(() => onGameOverRef.current(info), 0);

      return prev;
    });
  }, []);

  const gameOverRef = useRef(gameOver);
  gameOverRef.current = gameOver;

  // 正式開始遊戲
  const beginGame = useCallback(() => {
    setStatus('playing');
    lastFrameTimeRef.current = performance.now();

    setState(prev => ({
      ...prev,
      timeLeft: GAME_DURATION,
      target: spawnTarget(difficultyRef.current),
      targetSpawnTime: performance.now(),
    }));

    // 開始遊戲迴圈
    const loop = (now: number) => {
      if (statusRef.current !== 'playing') return;

      const dt = Math.min((now - lastFrameTimeRef.current) / 1000, 0.1); // 秒，上限 0.1s 防止切頁暴衝
      lastFrameTimeRef.current = now;

      setState(prev => {
        // 更新時間
        const newTimeLeft = Math.max(0, prev.timeLeft - dt);

        // 檢查遊戲結束
        if (newTimeLeft <= 0) {
          gameOverRef.current();
          return { ...prev, timeLeft: 0 };
        }

        // 更新目標
        let { target } = prev;
        const { targetSpawnTime, hits, maxCombo, reactionTimes } = prev;
        let { misses, combo, score } = prev;

        if (target && !target.clicked) {
          const { target: updatedTarget, expired } = updateTarget(target, dt, difficultyRef.current);
          target = updatedTarget;

          // 目標過期 = miss
          if (expired) {
            misses++;
            combo = 0;
            const penalty = DIFFICULTY_CONFIG[difficultyRef.current].missPenalty;
            score = Math.max(0, score - penalty);
          }
        }

        return {
          ...prev,
          timeLeft: newTimeLeft,
          target,
          targetSpawnTime,
          hits,
          misses,
          combo,
          maxCombo,
          score,
          reactionTimes,
        };
      });

      animationIdRef.current = requestAnimationFrame(loop);
    };

    animationIdRef.current = requestAnimationFrame(loop);
  }, []);

  const beginGameRef = useRef(beginGame);
  beginGameRef.current = beginGame;

  // 開始倒數 (倒數結束後自動進入遊戲)
  const startCountdown = useCallback(() => {
    setStatus('countdown');
    countdownRef.current = COUNTDOWN_DURATION;
    setCountdown(COUNTDOWN_DURATION);

    const tick = () => {
      countdownRef.current--;
      setCountdown(countdownRef.current);
      if (countdownRef.current > 0) {
        countdownTimerRef.current = setTimeout(tick, 1000);
      } else {
        beginGameRef.current();
      }
    };

    countdownTimerRef.current = setTimeout(tick, 1000);
  }, []);

  // 處理點擊
  const onClick = useCallback((clientX: number, clientY: number) => {
    if (statusRef.current !== 'playing') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (LOGICAL_W / rect.width);
    const y = (clientY - rect.top) * (LOGICAL_H / rect.height);

    setState(prev => {
      const { target, targetSpawnTime, hits, misses, combo, maxCombo, score, reactionTimes } = prev;

      if (target && !target.clicked && checkHit(target, x, y)) {
        // 命中!
        const reactionTime = performance.now() - targetSpawnTime;
        const newHits = hits + 1;
        const newCombo = combo + 1;
        const newMaxCombo = Math.max(maxCombo, newCombo);
        const earned = calculateHitScore(target, reactionTime, newCombo, difficultyRef.current);
        const newScore = score + earned;
        const newReactionTimes = [...reactionTimes, reactionTime];

        // 生成新目標
        const newTarget = spawnTarget(difficultyRef.current);
        const newTargetSpawnTime = performance.now();

        return {
          ...prev,
          target: newTarget,
          targetSpawnTime: newTargetSpawnTime,
          hits: newHits,
          combo: newCombo,
          maxCombo: newMaxCombo,
          score: newScore,
          reactionTimes: newReactionTimes,
        };
      } else {
        // 失誤
        const penalty = DIFFICULTY_CONFIG[difficultyRef.current].missPenalty;
        return {
          ...prev,
          misses: misses + 1,
          combo: 0,
          score: Math.max(0, score - penalty),
        };
      }
    });
  }, []);

  // 公開的 start 方法
  const start = useCallback(() => {
    resetState();
    startCountdown();
  }, [resetState, startCountdown]);

  // 清理
  useEffect(() => {
    return () => {
      if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
      if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    };
  }, []);

  return {
    state,
    status,
    countdown,
    start,
    onClick,
    canvasRef,
  };
}
