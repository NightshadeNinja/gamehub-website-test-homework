import { describe, it, expect } from 'vitest';
import {
  Pos,
  COLS,
  ROWS,
  opposite,
  turn,
  enqueueTurn,
  samePos,
  isWall,
  randomFood,
  initSnake,
  initialSnakeState,
  step,
  tickMs,
  isWin,
  type SnakeState,
} from '../logic';
import { reducer } from '../useGameSnake';

describe('Snake logic', () => {
  // Helper to create deterministic rng
  const fixedRng = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length];
  };

  /** SnakeState literal with dirQueue as the only required extra. */
  const stateWith = (overrides: Partial<SnakeState>): SnakeState => ({
    snake: [
      { x: 5, y: 10 },
      { x: 4, y: 10 },
      { x: 3, y: 10 },
    ],
    food: { x: 10, y: 10 },
    dir: 'right',
    dirQueue: [],
    score: 0,
    apples: 0,
    over: false,
    ...overrides,
  });

  describe('opposite', () => {
    it('returns the opposite direction', () => {
      expect(opposite('up')).toBe('down');
      expect(opposite('down')).toBe('up');
      expect(opposite('left')).toBe('right');
      expect(opposite('right')).toBe('left');
    });
  });

  describe('turn', () => {
    it('allows perpendicular turns', () => {
      expect(turn('up', 'left')).toBe('left');
      expect(turn('up', 'right')).toBe('right');
      expect(turn('down', 'left')).toBe('left');
      expect(turn('down', 'right')).toBe('right');
      expect(turn('left', 'up')).toBe('up');
      expect(turn('left', 'down')).toBe('down');
      expect(turn('right', 'up')).toBe('up');
      expect(turn('right', 'down')).toBe('down');
    });

    it('ignores direct reversal (180° turn)', () => {
      expect(turn('up', 'down')).toBe('up');
      expect(turn('down', 'up')).toBe('down');
      expect(turn('left', 'right')).toBe('left');
      expect(turn('right', 'left')).toBe('right');
    });

    it('allows same direction', () => {
      expect(turn('up', 'up')).toBe('up');
      expect(turn('down', 'down')).toBe('down');
      expect(turn('left', 'left')).toBe('left');
      expect(turn('right', 'right')).toBe('right');
    });
  });

  describe('enqueueTurn (input queue)', () => {
    it('queues a perpendicular turn', () => {
      const state = stateWith({ dir: 'right' });
      const next = enqueueTurn(state, 'up');
      expect(next.dirQueue).toEqual(['up']);
      // Pure: original untouched
      expect(state.dirQueue).toEqual([]);
    });

    it('queues two turns so quick consecutive inputs both register', () => {
      // Moving right; player presses Up then Left within one tick.
      const s1 = enqueueTurn(stateWith({ dir: 'right' }), 'up');
      const s2 = enqueueTurn(s1, 'left');
      expect(s2.dirQueue).toEqual(['up', 'left']);
    });

    it('rejects a reversal relative to the last queued turn, not just dir', () => {
      // Moving right: Up is queued. Down does not reverse dir ('right'),
      // but it WOULD reverse 'up' (the direction the snake will be moving
      // when this turn applies) — so it must be rejected.
      const s1 = enqueueTurn(stateWith({ dir: 'right' }), 'up');
      const s2 = enqueueTurn(s1, 'down');
      expect(s2.dirQueue).toEqual(['up']);
    });

    it('accepts a turn perpendicular to the last queued turn', () => {
      // Moving right, Up queued, then Left: relative to the pending 'up',
      // left is perpendicular — legal, and safe because the snake will have
      // moved up one cell before the left turn applies.
      const s1 = enqueueTurn(stateWith({ dir: 'right' }), 'up');
      const s2 = enqueueTurn(s1, 'left');
      expect(s2.dirQueue).toEqual(['up', 'left']);
    });

    it('rejects a direct reversal of the current direction', () => {
      const state = stateWith({ dir: 'right' });
      const next = enqueueTurn(state, 'left');
      expect(next).toBe(state); // unchanged, same reference
      expect(next.dirQueue).toEqual([]);
    });

    it('ignores a turn identical to the pending direction', () => {
      const s1 = enqueueTurn(stateWith({ dir: 'right' }), 'up');
      const s2 = enqueueTurn(s1, 'up');
      expect(s2.dirQueue).toEqual(['up']);
      expect(s2).toBe(s1);
    });

    it('caps the queue at 2 entries', () => {
      let state = stateWith({ dir: 'right' });
      state = enqueueTurn(state, 'up');
      state = enqueueTurn(state, 'down'); // reversal of 'up' → rejected
      state = enqueueTurn(state, 'left');
      expect(state.dirQueue).toEqual(['up', 'left']);
      const full = enqueueTurn(state, 'right'); // queue already full
      expect(full.dirQueue).toEqual(['up', 'left']);
      expect(full).toBe(state);
    });
  });

  describe('samePos', () => {
    it('returns true for same coordinates', () => {
      expect(samePos({ x: 5, y: 5 }, { x: 5, y: 5 })).toBe(true);
    });

    it('returns false for different coordinates', () => {
      expect(samePos({ x: 5, y: 5 }, { x: 6, y: 5 })).toBe(false);
      expect(samePos({ x: 5, y: 5 }, { x: 5, y: 6 })).toBe(false);
    });
  });

  describe('isWall', () => {
    it('returns true for positions outside left boundary', () => {
      expect(isWall({ x: -1, y: 5 })).toBe(true);
    });

    it('returns true for positions outside right boundary', () => {
      expect(isWall({ x: COLS, y: 5 })).toBe(true);
    });

    it('returns true for positions outside top boundary', () => {
      expect(isWall({ x: 5, y: -1 })).toBe(true);
    });

    it('returns true for positions outside bottom boundary', () => {
      expect(isWall({ x: 5, y: ROWS })).toBe(true);
    });

    it('returns false for positions inside boundaries', () => {
      expect(isWall({ x: 0, y: 0 })).toBe(false);
      expect(isWall({ x: COLS - 1, y: ROWS - 1 })).toBe(false);
      expect(isWall({ x: 10, y: 10 })).toBe(false);
    });
  });

  describe('randomFood', () => {
    it('never lands on snake body', () => {
      const snake: Pos[] = [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 3, y: 5 },
      ];
      const rng = fixedRng([0, 0.5, 0.9]);
      for (let i = 0; i < 100; i++) {
        const food = randomFood(snake, rng);
        expect(snake.some((p) => samePos(p, food))).toBe(false);
      }
    });

    it('returns the only free cell when board is nearly full', () => {
      const snake: Pos[] = [];
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          snake.push({ x, y });
        }
      }
      // Remove the last cell to make one free space
      const expectedFree = snake.pop()!;
      const food = randomFood(snake, () => 0);
      expect(samePos(food, expectedFree)).toBe(true);
    });

    it('accepts injected rng for deterministic tests', () => {
      const snake: Pos[] = [{ x: 5, y: 5 }];
      const rng = fixedRng([0]);
      const food = randomFood(snake, rng);
      expect(food.x).toBe(0);
      expect(food.y).toBe(0);
    });
  });

  describe('initSnake', () => {
    it('creates snake with 3 segments horizontal at middle row', () => {
      const state = initSnake(fixedRng([0]));
      expect(state.snake).toEqual([
        { x: 5, y: Math.floor(ROWS / 2) },
        { x: 4, y: Math.floor(ROWS / 2) },
        { x: 3, y: Math.floor(ROWS / 2) },
      ]);
    });

    it('sets initial direction to right with empty queue', () => {
      const state = initSnake(fixedRng([0]));
      expect(state.dir).toBe('right');
      expect(state.dirQueue).toEqual([]);
    });

    it('initializes score and apples to 0', () => {
      const state = initSnake(fixedRng([0]));
      expect(state.score).toBe(0);
      expect(state.apples).toBe(0);
    });

    it('sets over to false', () => {
      const state = initSnake(fixedRng([0]));
      expect(state.over).toBe(false);
    });

    it('places food not on snake', () => {
      const state = initSnake(fixedRng([0]));
      expect(state.snake.some((p) => samePos(p, state.food))).toBe(false);
    });

    it('initialSnakeState is deterministic (safe for SSR)', () => {
      expect(initialSnakeState.snake).toEqual([
        { x: 5, y: Math.floor(ROWS / 2) },
        { x: 4, y: Math.floor(ROWS / 2) },
        { x: 3, y: Math.floor(ROWS / 2) },
      ]);
      expect(initialSnakeState.food).toEqual({ x: 0, y: 0 });
      expect(initialSnakeState.over).toBe(false);
    });
  });

  describe('step', () => {
    it('moves the head in the current direction', () => {
      const state = initSnake(fixedRng([0]));
      // snake at (5,10), (4,10), (3,10), dir=right
      const newState = step(state, fixedRng([0]));
      expect(newState.snake[0]).toEqual({ x: 6, y: 10 });
    });

    it('leaves tail alone when not eating (snake moves forward)', () => {
      const state = initSnake(fixedRng([0]));
      const newState = step(state, fixedRng([0]));
      // Tail should move from (3,10) to (4,10)
      expect(newState.snake[newState.snake.length - 1]).toEqual({ x: 4, y: 10 });
    });

    it('applies one queued turn per tick', () => {
      const state = stateWith({ dir: 'right', dirQueue: ['up', 'left'] });
      const r1 = step(state, fixedRng([0]));
      expect(r1.dir).toBe('up');
      expect(r1.dirQueue).toEqual(['left']);
      const r2 = step(r1, fixedRng([0]));
      expect(r2.dir).toBe('left');
      expect(r2.dirQueue).toEqual([]);
    });

    it('keeps direction when queue is empty', () => {
      const state = stateWith({ dir: 'right' });
      const next = step(state, fixedRng([0]));
      expect(next.dir).toBe('right');
      expect(next.dirQueue).toEqual([]);
    });

    it('grows the snake when eating', () => {
      // Place food at (6,10) where head will move
      const state = stateWith({
        food: { x: 6, y: 10 },
      });
      const newState = step(state, fixedRng([0]));
      expect(newState.snake.length).toBe(4);
      expect(newState.snake[0]).toEqual({ x: 6, y: 10 });
      // Tail should stay at (3,10) because snake grew
      expect(newState.snake[3]).toEqual({ x: 3, y: 10 });
    });

    it('increments score by 10 when eating', () => {
      const state = stateWith({ food: { x: 6, y: 10 } });
      const newState = step(state, fixedRng([0]));
      expect(newState.score).toBe(10);
    });

    it('increments apples when eating', () => {
      const state = stateWith({ food: { x: 6, y: 10 } });
      const newState = step(state, fixedRng([0]));
      expect(newState.apples).toBe(1);
    });

    it('is pure - does not mutate input state', () => {
      const state = initSnake(fixedRng([0]));
      const snapshot = JSON.stringify(state);
      step(state, fixedRng([0]));
      expect(JSON.stringify(state)).toBe(snapshot);
    });

    it('sets over=true on wall collision', () => {
      const state = stateWith({
        snake: [
          { x: 0, y: 10 },
          { x: 1, y: 10 },
          { x: 2, y: 10 },
        ],
        dir: 'left',
      });
      const newState = step(state, fixedRng([0]));
      expect(newState.over).toBe(true);
    });

    it('sets over=true on self collision', () => {
      // Snake in a U shape, moving down into itself
      // Head at (5,5), body goes down, right, up - head moving down hits body at (5,6)
      const state = stateWith({
        snake: [
          { x: 5, y: 5 }, // head
          { x: 5, y: 6 },
          { x: 5, y: 7 },
          { x: 6, y: 7 },
          { x: 6, y: 6 },
        ],
        food: { x: 3, y: 5 },
        dir: 'down',
      });
      const newState = step(state, fixedRng([0]));
      expect(newState.over).toBe(true);
    });

    it('moving into the cell the tail is vacating is legal', () => {
      // 3-segment snake moving right, then down, then left, then up.
      // On the final step the head re-enters (5,5), which was vacated by the tail
      // two steps earlier — so it must be legal, not a collision.
      const state3 = stateWith({
        snake: [
          { x: 5, y: 5 },
          { x: 4, y: 5 },
          { x: 3, y: 5 },
        ],
        food: { x: 10, y: 10 },
        dir: 'right',
      });
      const r1 = step(state3, fixedRng([0])); // [(6,5), (5,5), (4,5)]
      const r1t: SnakeState = { ...r1, dirQueue: ['down'] };
      const r2 = step(r1t, fixedRng([0])); // [(6,6), (6,5), (5,5)]
      const r2t: SnakeState = { ...r2, dirQueue: ['left'] };
      const r3 = step(r2t, fixedRng([0])); // [(5,6), (6,6), (6,5)]
      const r3t: SnakeState = { ...r3, dirQueue: ['up'] };
      const r4 = step(r3t, fixedRng([0])); // [(5,5), (5,6), (6,6)] - (5,5) was vacated!
      expect(r4.over).toBe(false);
      expect(r4.snake[0]).toEqual({ x: 5, y: 5 });
    });

    it('Up-then-Left while moving right never reverses the snake', () => {
      // Simulate the fast double-input scenario end to end: the queue holds
      // ['up', 'left'] as the snake moves right. Neither queued step may
      // send the snake back over its own body.
      let state = stateWith({
        snake: [
          { x: 5, y: 10 },
          { x: 4, y: 10 },
          { x: 3, y: 10 },
        ],
        food: { x: 15, y: 15 },
        dir: 'right',
      });
      state = enqueueTurn(state, 'up');
      state = enqueueTurn(state, 'left');
      expect(state.dirQueue).toEqual(['up', 'left']);

      const r1 = step(state, fixedRng([0])); // up: head (5,9)
      expect(r1.over).toBe(false);
      expect(r1.snake[0]).toEqual({ x: 5, y: 9 });

      const r2 = step(r1, fixedRng([0])); // left: head (4,9)
      expect(r2.over).toBe(false);
      expect(r2.snake[0]).toEqual({ x: 4, y: 9 });
      // Body never reversed onto itself
      const seen = new Set(r2.snake.map((p) => `${p.x},${p.y}`));
      expect(seen.size).toBe(r2.snake.length);
    });

    it('a reversal request via the queue is ignored and the snake survives', () => {
      // Moving right; player slams Left (reversal) — must be dropped.
      let state = stateWith({ dir: 'right' });
      state = enqueueTurn(state, 'left');
      expect(state.dirQueue).toEqual([]);
      const next = step(state, fixedRng([0]));
      expect(next.over).toBe(false);
      expect(next.snake[0]).toEqual({ x: 6, y: 10 });
    });
  });

  describe('tickMs', () => {
    it('decreases with apples eaten', () => {
      expect(tickMs(0)).toBe(160);
      expect(tickMs(1)).toBe(154);
      expect(tickMs(10)).toBe(100);
    });

    it('clamps at minimum', () => {
      expect(tickMs(20)).toBe(70);
      expect(tickMs(100)).toBe(70);
    });

    it('accepts custom base and min', () => {
      expect(tickMs(0, 200, 50)).toBe(200);
      expect(tickMs(10, 200, 50)).toBe(140);
      expect(tickMs(50, 200, 50)).toBe(50);
    });
  });

  describe('isWin', () => {
    it('returns true when snake fills the board', () => {
      const state = stateWith({
        snake: Array.from({ length: COLS * ROWS }, (_, i) => ({
          x: i % COLS,
          y: Math.floor(i / COLS),
        })),
      });
      expect(isWin(state)).toBe(true);
    });

    it('returns false when snake does not fill the board', () => {
      const state = initSnake(fixedRng([0]));
      expect(isWin(state)).toBe(false);
    });
  });

  describe('step returns same object when over is true', () => {
    it('does not modify state after game over', () => {
      const state = stateWith({
        snake: [
          { x: 0, y: 10 },
          { x: 1, y: 10 },
          { x: 2, y: 10 },
        ],
        dir: 'left',
        over: true,
      });
      const newState = step(state, fixedRng([0]));
      expect(newState).toBe(state);
    });
  });
});

describe('Snake reducer', () => {
  type GameState = ReturnType<typeof reducer>;
  const NOW = 1_000_000;

  const runningGame = (state: SnakeState, overrides: Partial<GameState> = {}): GameState => ({
    state,
    status: 'running',
    startedAt: NOW - 5000,
    elapsedMs: 0,
    ...overrides,
  });

  const fatalState = (): SnakeState => ({
    snake: [
      { x: 0, y: 10 },
      { x: 1, y: 10 },
      { x: 2, y: 10 },
    ],
    food: { x: 15, y: 15 },
    dir: 'left',
    dirQueue: [],
    score: 30,
    apples: 3,
    over: false,
  });

  it('a fatal tick transitions status to over', () => {
    const game = runningGame(fatalState());
    const next = reducer(game, { type: 'tick', rng: () => 0, now: NOW });
    expect(next.state.over).toBe(true);
    expect(next.status).toBe('over');
  });

  it('a non-fatal tick keeps status running', () => {
    // Snake moving right with clear space ahead: head (5,10), body behind.
    const safe = fatalState();
    safe.snake = [
      { x: 5, y: 10 },
      { x: 4, y: 10 },
      { x: 3, y: 10 },
    ];
    safe.dir = 'right';
    const game = runningGame(safe);
    const next = reducer(game, { type: 'tick', rng: () => 0, now: NOW });
    expect(next.state.over).toBe(false);
    expect(next.status).toBe('running');
  });

  it('pause banks elapsed time; resume starts a new segment', () => {
    let game = runningGame(fatalState());
    // Ran for 5000ms since startedAt (NOW - 5000), then pause at NOW.
    game = reducer(game, { type: 'pause', now: NOW });
    expect(game.status).toBe('paused');
    expect(game.elapsedMs).toBe(5000);

    // Resume 2000s later; the paused gap must not count toward duration.
    const resumeAt = NOW + 2_000_000;
    game = reducer(game, { type: 'resume', now: resumeAt });
    expect(game.status).toBe('running');
    expect(game.startedAt).toBe(resumeAt);
    expect(game.elapsedMs).toBe(5000);
  });

  it('pause/resume preserves total duration across multiple segments', () => {
    let game = runningGame(fatalState());
    game = reducer(game, { type: 'pause', now: NOW }); // bank 5000ms
    game = reducer(game, { type: 'resume', now: NOW + 60_000 });
    // Second segment runs 3000ms more.
    game = reducer(game, { type: 'pause', now: NOW + 63_000 });
    expect(game.elapsedMs).toBe(8000);
    // Total duration formula: elapsedMs + (now - startedAt)
    const total = game.elapsedMs + (0); // segment not started; just banked time
    expect(total).toBe(8000);
    // If reported at NOW + 63_500 (500ms into a hypothetical segment — but we
    // are paused, so startedAt is stale; the hook only reports while over).
    // Verify via a resume + immediate game-over tick instead:
    game = reducer(game, { type: 'resume', now: NOW + 63_000 });
    game = reducer(game, { type: 'tick', rng: () => 0, now: NOW + 63_100 });
    expect(game.status).toBe('over');
    // 8000ms banked + 100ms running = 8.1s → rounds to 8
    const durationSec = Math.max(0, Math.round((game.elapsedMs + (NOW + 63_100 - game.startedAt)) / 1000));
    expect(durationSec).toBe(8);
  });

  it('start resets elapsedMs and uses a fresh board', () => {
    const game = runningGame(fatalState(), { status: 'idle', elapsedMs: 9999 });
    const next = reducer(game, { type: 'start', rng: () => 0, now: NOW });
    expect(next.status).toBe('running');
    expect(next.elapsedMs).toBe(0);
    expect(next.startedAt).toBe(NOW);
    expect(next.state.over).toBe(false);
    expect(next.state.score).toBe(0);
  });

  it('reset returns to idle with zeroed elapsed time', () => {
    let game = runningGame(fatalState());
    game = reducer(game, { type: 'pause', now: NOW });
    game = reducer(game, { type: 'reset', rng: () => 0, now: NOW });
    expect(game.status).toBe('idle');
    expect(game.elapsedMs).toBe(0);
  });

  it('ignores turn input while not running', () => {
    const game: GameState = {
      state: fatalState(),
      status: 'paused',
      startedAt: NOW,
      elapsedMs: 0,
    };
    const next = reducer(game, { type: 'turn', dir: 'up' });
    expect(next).toBe(game);
  });

  it('start is rejected unless idle', () => {
    const game = runningGame(fatalState());
    expect(reducer(game, { type: 'start', rng: () => 0, now: NOW })).toBe(game);
  });
});
