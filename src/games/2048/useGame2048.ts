'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  addRandomTile,
  getMaxTile,
  hasWon,
  isGameOver,
  move,
  newBoard,
  type Board,
  type Direction,
} from './logic';

const MOVE_KEYS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  d: 'right',
  w: 'up',
  s: 'down',
  A: 'left',
  D: 'right',
  W: 'up',
  S: 'down',
};

export interface Game2048EndInfo {
  score: number;
  maxTile: number;
  moves: number;
  won: boolean;
  durationSec: number;
}

export interface UseGame2048Options {
  onGameOver?: (info: Game2048EndInfo) => void;
}

interface GameState {
  board: Board;
  score: number;
  moves: number;
  won: boolean;
  over: boolean;
  startedAt: number;
  ended: Game2048EndInfo | null;
}

/** Actions carry their own rng and clock so the reducer stays deterministic. */
type Action =
  | { type: 'move'; dir: Direction; rng: () => number; now: number }
  | { type: 'reset'; rng: () => number; now: number };

function initState(rng: () => number, now: number): GameState {
  return {
    board: newBoard(rng),
    score: 0,
    moves: 0,
    won: false,
    over: false,
    startedAt: now,
    ended: null,
  };
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'reset') return initState(action.rng, action.now);
  if (state.over) return state;

  const { board: moved, score: gained, moved: changed } = move(state.board, action.dir);
  if (!changed) return state;

  const board = addRandomTile(moved, action.rng);
  const score = state.score + gained;
  const won = state.won || hasWon(board);
  const over = isGameOver(board);

  const ended: Game2048EndInfo | null = over
    ? {
        score,
        maxTile: getMaxTile(board),
        moves: state.moves + 1,
        won,
        durationSec: Math.max(0, Math.round((action.now - state.startedAt) / 1000)),
      }
    : null;

  return { board, score, moves: state.moves + 1, won, over, startedAt: state.startedAt, ended };
}

export function useGame2048({ onGameOver }: UseGame2048Options = {}) {
  const [state, dispatch] = useReducer(reducer, null, _s => initState(Math.random, Date.now()));
  const [best, setBest] = useState(0);
  const reported = useRef(false);
  const onGameOverRef = useRef(onGameOver);

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  const doMove = useCallback((dir: Direction) => {
    dispatch({ type: 'move', dir, rng: Math.random, now: Date.now() });
  }, []);

  const reset = useCallback(() => {
    reported.current = false;
    setBest(0);
    dispatch({ type: 'reset', rng: Math.random, now: Date.now() });
  }, []);

  useEffect(() => {
    setBest(b => Math.max(b, state.score));
  }, [state.score]);

  // Report game over as a side effect, outside the reducer.
  useEffect(() => {
    if (state.ended && !reported.current) {
      reported.current = true;
      onGameOverRef.current?.(state.ended);
    }
  }, [state.ended]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const dir = MOVE_KEYS[e.key];
      if (!dir) return;
      e.preventDefault();
      doMove(dir);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [doMove]);

  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    touchStart.current = null;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; // ignore taps
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 'right' : 'left');
    else doMove(dy > 0 ? 'down' : 'up');
  }, [doMove]);

  return {
    board: state.board,
    score: state.score,
    best,
    moves: state.moves,
    won: state.won,
    over: state.over,
    move: doMove,
    reset,
    onTouchStart,
    onTouchEnd,
  };
}