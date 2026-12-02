'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  type Direction,
  type SnakeState,
  initSnake,
  isWin,
  step,
  tickMs,
  turn,
  type Pos,
} from './logic';

const MOVE_KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  W: 'up',
  S: 'down',
  A: 'left',
  D: 'right',
};

export type SnakeStatus = 'idle' | 'running' | 'paused' | 'over';

export interface GameSnakeEndInfo {
  score: number;
  apples: number;
  length: number;
  durationSec: number;
  won: boolean;
}

export interface UseGameSnakeOptions {
  onGameOver?: (info: GameSnakeEndInfo) => void;
}

type Action =
  | { type: 'tick'; rng: () => number; now: number }
  | { type: 'turn'; dir: Direction }
  | { type: 'start'; rng: () => number; now: number }
  | { type: 'pause' }
  | { type: 'resume'; now: number }
  | { type: 'reset'; rng: () => number; now: number };

function initGameState(rng: () => number, now: number): { state: SnakeState; status: SnakeStatus; startedAt: number } {
  return {
    state: initSnake(rng),
    status: 'idle',
    startedAt: now,
  };
}

function reducer(
  current: { state: SnakeState; status: SnakeStatus; startedAt: number },
  action: Action
): { state: SnakeState; status: SnakeStatus; startedAt: number } {
  switch (action.type) {
    case 'start': {
      if (current.status !== 'idle') return current;
      return { ...current, status: 'running', startedAt: action.now, state: initSnake(action.rng) };
    }
    case 'pause': {
      if (current.status !== 'running') return current;
      return { ...current, status: 'paused' };
    }
    case 'resume': {
      if (current.status !== 'paused') return current;
      return { ...current, status: 'running', startedAt: action.now };
    }
    case 'reset': {
      return initGameState(action.rng, action.now);
    }
    case 'turn': {
      if (current.status !== 'running') return current;
      const nextDir = turn(current.state.nextDir, action.dir);
      return { ...current, state: { ...current.state, nextDir } };
    }
    case 'tick': {
      if (current.status !== 'running') return current;
      return { ...current, state: step(current.state, action.rng) };
    }
  }
}

export function useGameSnake({ onGameOver }: UseGameSnakeOptions = {}) {
  const [game, dispatch] = useReducer(reducer, null, (_s) => initGameState(Math.random, Date.now()));
  const { state, status, startedAt } = game;
  const reported = useRef(false);
  const onGameOverRef = useRef(onGameOver);
  const animationRef = useRef<number | null>(null);
  const accumulatorRef = useRef(0);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  const start = useCallback(() => {
    dispatch({ type: 'start', rng: Math.random, now: Date.now() });
    reported.current = false;
  }, []);

  const pause = useCallback(() => {
    dispatch({ type: 'pause' });
  }, []);

  const resume = useCallback(() => {
    dispatch({ type: 'resume', now: Date.now() });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: 'reset', rng: Math.random, now: Date.now() });
    reported.current = false;
  }, []);

  const move = useCallback((dir: Direction) => {
    dispatch({ type: 'turn', dir });
  }, []);

  // Game loop with fixed timestep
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

      const dt = now - lastTimeRef.current;
      lastTimeRef.current = now;
      accumulatorRef.current += dt;

      const stepMs = tickMs(state.apples);

      while (accumulatorRef.current >= stepMs) {
        dispatch({ type: 'tick', rng: Math.random, now });
        accumulatorRef.current -= stepMs;
      }

      animationRef.current = requestAnimationFrame(loop);
    };

    // Reset timing refs on (re)start to avoid a burst of ticks after pause
    lastTimeRef.current = performance.now();
    accumulatorRef.current = 0;
    animationRef.current = requestAnimationFrame(loop);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [status, state.apples]);

  // Report game over as a side effect, outside the reducer
  useEffect(() => {
    if (state.over && !reported.current) {
      reported.current = true;
      const durationSec = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      onGameOverRef.current?.({
        score: state.score,
        apples: state.apples,
        length: state.snake.length,
        durationSec,
        won: isWin(state),
      });
    }
  }, [state.over, startedAt, state]);

  // Keyboard controls
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Space: start / pause / resume / restart
      if (e.key === ' ') {
        e.preventDefault();
        if (status === 'running') pause();
        else if (status === 'paused') resume();
        else if (status === 'idle') start();
        else if (status === 'over') reset();
        return;
      }
      const dir = MOVE_KEYS[e.key];
      if (!dir) return;
      // Don't hijack typing in form fields (e.g. email box on login page).
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [status, move, pause, resume, start, reset]);

  // Touch controls
  const touchStartRef = useRef<Pos | null>(null);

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

      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; // ignore taps
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
      else move(dy > 0 ? 'down' : 'up');
    },
    [move]
  );

  return {
    state,
    status,
    start,
    pause,
    resume,
    reset,
    move,
    onTouchStart,
    onTouchEnd,
  };
}