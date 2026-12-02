'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  type MemoryState,
  flip,
  isComplete,
  newGame,
  resolveMismatch,
  PAIRS,
} from './logic';

const MISMATCH_DELAY_MS = 800;

export type MemoryStatus = 'idle' | 'running' | 'over';

export interface GameMemoryEndInfo {
  score: number;
  flips: number;
  pairs: number;
  durationSec: number;
}

export interface UseGameMemoryMatchOptions {
  onGameOver?: (info: GameMemoryEndInfo) => void;
}

type Action =
  | { type: 'start'; rng: () => number; now: number }
  | { type: 'flip'; cardId: number }
  | { type: 'resolveMismatch' }
  | { type: 'reset'; rng: () => number; now: number };

interface GameState {
  state: MemoryState;
  status: MemoryStatus;
  startedAt: number;
  ended: GameMemoryEndInfo | null;
}

function initGameState(rng: () => number, now: number): GameState {
  return {
    state: newGame(rng),
    status: 'idle',
    startedAt: now,
    ended: null,
  };
}

function reducer(current: GameState, action: Action): GameState {
  switch (action.type) {
    case 'start': {
      if (current.status !== 'idle') return current;
      return { ...current, status: 'running', startedAt: action.now, state: newGame(action.rng) };
    }
    case 'flip': {
      if (current.status !== 'running') return current;
      const newState = flip(current.state, action.cardId);
      const complete = isComplete(newState);
      return {
        ...current,
        state: newState,
        status: complete ? 'over' : 'running',
        ended: complete
          ? {
              score: 0, // will be calculated in the hook
              flips: newState.flips,
              pairs: PAIRS,
              durationSec: 0, // will be calculated in the hook
            }
          : null,
      };
    }
    case 'resolveMismatch': {
      if (current.status !== 'running') return current;
      return { ...current, state: resolveMismatch(current.state) };
    }
    case 'reset': {
      return initGameState(action.rng, action.now);
    }
  }
}

export function useGameMemoryMatch({ onGameOver }: UseGameMemoryMatchOptions = {}) {
  const [game, dispatch] = useReducer(reducer, null, (_s) =>
    initGameState(Math.random, Date.now())
  );
  const { state, status, ended } = game;
  const reported = useRef(false);
  const onGameOverRef = useRef(onGameOver);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  const start = useCallback(() => {
    dispatch({ type: 'start', rng: Math.random, now: Date.now() });
    reported.current = false;
    elapsedRef.current = 0;
  }, []);

  const reset = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    dispatch({ type: 'reset', rng: Math.random, now: Date.now() });
    reported.current = false;
    elapsedRef.current = 0;
  }, []);

  const onCardClick = useCallback((cardId: number) => {
    dispatch({ type: 'flip', cardId });
  }, []);

  // Handle mismatch resolution with delay
  useEffect(() => {
    if (state.selected.length === 2 && status === 'running') {
      const firstCard = state.cards.find((c) => c.id === state.selected[0])!;
      const secondCard = state.cards.find((c) => c.id === state.selected[1])!;
      if (firstCard.value !== secondCard.value) {
        timerRef.current = setTimeout(() => {
          dispatch({ type: 'resolveMismatch' });
          timerRef.current = null;
        }, MISMATCH_DELAY_MS);
      }
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [state.selected, state.cards, status]);

  // Timer for elapsed seconds
  useEffect(() => {
    if (status !== 'running') return;
    const interval = setInterval(() => {
      elapsedRef.current += 1;
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  // Report game over as a side effect
  useEffect(() => {
    if (ended && !reported.current) {
      reported.current = true;
      const durationSec = elapsedRef.current;
      // Scoring: base 1000, -25 per extra flip beyond pairs, -5 per second
      // Minimum score 100
      const extraFlips = Math.max(0, ended.flips - PAIRS);
      const score = Math.max(1000 - extraFlips * 25 - durationSec * 5, 100);
      onGameOverRef.current?.({
        ...ended,
        score,
        durationSec,
      });
    }
  }, [ended]);

  return {
    cards: state.cards,
    flips: state.flips,
    matches: state.matches,
    start,
    reset,
    onCardClick,
    status,
  };
}