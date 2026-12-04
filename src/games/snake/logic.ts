export interface Pos {
  x: number;
  y: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

export const COLS = 20;
export const ROWS = 20;

export const DELTAS: Record<Direction, Pos> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export interface SnakeState {
  snake: Pos[]; // head first
  food: Pos;
  dir: Direction;
  /** Pending turns (max 2), applied one per tick; blocks 180° reversals. */
  dirQueue: Direction[];
  score: number;
  apples: number;
  over: boolean;
}

export function opposite(dir: Direction): Direction {
  return OPPOSITE[dir];
}

/** Ignore a turn that would reverse the snake into itself. */
export function turn(current: Direction, requested: Direction): Direction {
  return OPPOSITE[current] === requested ? current : requested;
}

const MAX_QUEUE = 2;

/**
 * Enqueue a requested turn. Pure — returns the state unchanged when the
 * request is a no-op (reversal relative to the direction the snake will
 * actually be moving when this turn applies, or a full queue).
 */
export function enqueueTurn(state: SnakeState, requested: Direction): SnakeState {
  // Compare against the last direction the snake will have moved by the time
  // this turn takes effect: the last queued turn, or the current direction.
  const reference = state.dirQueue.length > 0 ? state.dirQueue[state.dirQueue.length - 1] : state.dir;
  if (OPPOSITE[reference] === requested) return state;
  if (reference === requested) return state;
  if (state.dirQueue.length >= MAX_QUEUE) return state;
  return { ...state, dirQueue: [...state.dirQueue, requested] };
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function isWall(pos: Pos, cols = COLS, rows = ROWS): boolean {
  return pos.x < 0 || pos.x >= cols || pos.y < 0 || pos.y >= rows;
}

export function randomFood(snake: Pos[], rng: () => number = Math.random, cols = COLS, rows = ROWS): Pos {
  const occupied = new Set(snake.map(p => `${p.x},${p.y}`));
  const free: Pos[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return snake[0];
  return free[Math.floor(rng() * free.length)];
}

export function initSnake(rng: () => number = Math.random): SnakeState {
  const midY = Math.floor(ROWS / 2);
  const snake: Pos[] = [
    { x: 5, y: midY },
    { x: 4, y: midY },
    { x: 3, y: midY },
  ];
  return {
    snake,
    food: randomFood(snake, rng),
    dir: 'right',
    dirQueue: [],
    score: 0,
    apples: 0,
    over: false,
  };
}

/**
 * Deterministic initial state for the first (server) render — no Math.random,
 * so server and client markup match. The real game still calls initSnake with
 * Math.random on 'start'.
 */
export const initialSnakeState: SnakeState = initSnake(() => 0);

/**
 * Advance the snake by one tick. Pure — the input state is never mutated.
 * Score is 10 per apple; eating grows the snake by one segment.
 */
export function step(state: SnakeState, rng: () => number = Math.random): SnakeState {
  if (state.over) return state;

  // Apply one queued turn per tick. Entries were validated against the
  // direction the snake will actually be moving, so no reversal is possible.
  const [nextTurn, ...restQueue] = state.dirQueue;
  const dir = nextTurn ?? state.dir;
  const dirQueue = nextTurn ? restQueue : state.dirQueue;
  const delta = DELTAS[dir];
  const head = state.snake[0];
  const nextHead: Pos = { x: head.x + delta.x, y: head.y + delta.y };

  if (isWall(nextHead)) {
    return { ...state, dir, dirQueue, over: true };
  }

  const eating = samePos(nextHead, state.food);
  // The tail vacates its cell this tick unless we eat, so moving into the
  // current tail position is legal.
  const body = eating ? state.snake : state.snake.slice(0, -1);

  if (body.some(p => samePos(p, nextHead))) {
    return { ...state, dir, dirQueue, over: true };
  }

  const snake = [nextHead, ...body];

  if (!eating) {
    return { ...state, snake, dir, dirQueue, over: false };
  }

  const apples = state.apples + 1;
  return {
    ...state,
    snake,
    dir,
    dirQueue,
    food: randomFood(snake, rng),
    score: state.score + 10,
    apples,
    over: false,
  };
}

/** Difficulty ramps with apples eaten, floored so it stays playable. */
export function tickMs(apples: number, base = 160, min = 70): number {
  return Math.max(min, base - apples * 6);
}

/** True when the snake fills the board — a perfect run. */
export function isWin(state: SnakeState, cols = COLS, rows = ROWS): boolean {
  return state.snake.length >= cols * rows;
}