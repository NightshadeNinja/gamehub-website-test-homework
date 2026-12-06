'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  type RacingState,
  type RacingEndInfo,
  initRacingState,
  step,
  changeLane,
  calculateDurationSec,
  validateScore,
} from './logic';

const MOVE_KEYS: Record<string, -1 | 1> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  a: -1,
  d: 1,
  A: -1,
  D: 1,
};

export type RacingStatus = 'idle' | 'running' | 'over';

interface GameState {
  state: RacingState;
  status: RacingStatus;
  startedAt: number;
  elapsedMs: number;
}

function initGameState(rng: () => number, now: number): GameState {
  return {
    state: initRacingState(rng),
    status: 'idle',
    startedAt: now,
    elapsedMs: 0,
  };
}

function totalElapsedMs(game: GameState, now: number): number {
  return game.elapsedMs + Math.max(0, now - game.startedAt);
}

type Action =
  | { type: 'tick'; dt: number; now: number; rng: () => number }
  | { type: 'turn'; dir: -1 | 1 }
  | { type: 'start'; now: number; rng: () => number };

export function reducer(current: GameState, action: Action): GameState {
  switch (action.type) {
    case 'start': {
      // 從任何狀態 (idle / running / over) 都能開一局新遊戲
      return { ...current, status: 'running', startedAt: action.now, elapsedMs: 0, state: initRacingState(action.rng) };
    }
    case 'turn': {
      if (current.status !== 'running') return current;
      return { ...current, state: changeLane(current.state, action.dir) };
    }
    case 'tick': {
      if (current.status !== 'running') return current;
      const gameTimeMs = totalElapsedMs(current, action.now);
      const newState = step(current.state, action.dt, gameTimeMs, action.rng);
      return {
        ...current,
        state: newState,
        status: newState.over ? 'over' : 'running',
      };
    }
  }
}

export interface UseGameRacingOptions {
  onGameOver?: (info: RacingEndInfo) => void;
}

export function useGameRacing({ onGameOver }: UseGameRacingOptions = {}) {
  const [game, dispatch] = useReducer(reducer, null, (_s) => initGameState(initialSeedRng, 0));
  // startedAt 以 performance.now() 時間軸為準；初始 0 表示尚未開始
  const { state, status, startedAt, elapsedMs } = game;
  const reported = useRef(false);
  const onGameOverRef = useRef(onGameOver);
  const animationRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  const start = useCallback(() => {
    // 開始 / 重新開始一局 (統一使用 performance.now() 時間軸，與 rAF timestamp 同一時鐘)
    dispatch({ type: 'start', rng: Math.random, now: performance.now() });
    reported.current = false;
  }, []);

  const move = useCallback((dir: -1 | 1) => {
    dispatch({ type: 'turn', dir });
  }, []);

  // 註：切換分頁時 rAF 會自動停止，回來後 dt clamp (250ms) 防止狀態暴衝，
  // 遊戲時間以「實際經過時間」計算，故隱藏分頁的時間也會計入遊戲時長。

  // Game loop with fixed-ish timestep (rAF based)
  useEffect(() => {
    if (status !== 'running') {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      return;
    }

    const loop = (now: number) => {
      if (status !== 'running') return;

      // Clamp dt to prevent burst after tab wake
      const dt = Math.min(now - lastTimeRef.current, 250) / 1000; // seconds
      lastTimeRef.current = now;

      dispatch({ type: 'tick', dt, now, rng: Math.random });

      animationRef.current = requestAnimationFrame(loop);
    };

    lastTimeRef.current = performance.now();
    animationRef.current = requestAnimationFrame(loop);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [status]);

  // Report game over
  useEffect(() => {
    if (state.over && !reported.current) {
      reported.current = true;
      // performance.now() 時間軸與 startedAt 同一時鐘，可安全相減
      const durationSec = calculateDurationSec(startedAt, elapsedMs, performance.now());
      onGameOverRef.current?.({
        score: state.score,
        distance: state.distance,
        maxSpeed: state.speed,
        durationSec,
      });
    }
  }, [state.over, startedAt, elapsedMs, state]);

  // Keyboard controls
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (status !== 'running') start();
        // running 時空白鍵不做任何事 (遊戲中誤觸不會中斷)
        return;
      }
      const dir = MOVE_KEYS[e.key];
      if (!dir) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [status, move, start]);

  // Touch controls (swipe left/right)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }, []);

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!touchStartRef.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartRef.current.x;
      const dy = t.clientY - touchStartRef.current.y;
      touchStartRef.current = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return; // ignore taps
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1);
    },
    [move]
  );

  return {
    state,
    status,
    start,
    move,
    onTouchStart,
    onTouchEnd,
  };
}

/** Deterministic RNG for SSR hydration match */
function initialSeedRng(): number {
  return 0;
}

// Export validator for GameAdapter
export const validate = validateScore;