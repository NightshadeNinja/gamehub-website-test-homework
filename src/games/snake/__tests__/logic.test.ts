import { describe, it, expect } from 'vitest';
import {
  Pos,
  COLS,
  ROWS,
  opposite,
  turn,
  samePos,
  isWall,
  randomFood,
  initSnake,
  step,
  tickMs,
  isWin,
  type SnakeState,
} from '../logic';

describe('Snake logic', () => {
  // Helper to create deterministic rng
  const fixedRng = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length];
  };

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

    it('sets initial direction to right', () => {
      const state = initSnake(fixedRng([0]));
      expect(state.dir).toBe('right');
      expect(state.nextDir).toBe('right');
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

    it('grows the snake when eating', () => {
      // Place food at (6,10) where head will move
      const state: SnakeState = {
        snake: [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }],
        food: { x: 6, y: 10 },
        dir: 'right',
        nextDir: 'right',
        score: 0,
        apples: 0,
        over: false,
      };
      const newState = step(state, fixedRng([0]));
      expect(newState.snake.length).toBe(4);
      expect(newState.snake[0]).toEqual({ x: 6, y: 10 });
      // Tail should stay at (3,10) because snake grew
      expect(newState.snake[3]).toEqual({ x: 3, y: 10 });
    });

    it('increments score by 10 when eating', () => {
      const state: SnakeState = {
        snake: [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }],
        food: { x: 6, y: 10 },
        dir: 'right',
        nextDir: 'right',
        score: 0,
        apples: 0,
        over: false,
      };
      const newState = step(state, fixedRng([0]));
      expect(newState.score).toBe(10);
    });

    it('increments apples when eating', () => {
      const state: SnakeState = {
        snake: [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }],
        food: { x: 6, y: 10 },
        dir: 'right',
        nextDir: 'right',
        score: 0,
        apples: 0,
        over: false,
      };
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
      const state: SnakeState = {
        snake: [{ x: 0, y: 10 }, { x: 1, y: 10 }, { x: 2, y: 10 }],
        food: { x: 5, y: 10 },
        dir: 'left',
        nextDir: 'left',
        score: 0,
        apples: 0,
        over: false,
      };
      const newState = step(state, fixedRng([0]));
      expect(newState.over).toBe(true);
    });

    it('sets over=true on self collision', () => {
      // Snake in a U shape, moving down into itself
      // Head at (5,5), body goes down, right, up - head moving down hits body at (5,6)
      const state: SnakeState = {
        snake: [
          { x: 5, y: 5 }, // head
          { x: 5, y: 6 },
          { x: 5, y: 7 },
          { x: 6, y: 7 },
          { x: 6, y: 6 },
        ],
        food: { x: 3, y: 5 },
        dir: 'down',
        nextDir: 'down',
        score: 0,
        apples: 0,
        over: false,
      };
      const newState = step(state, fixedRng([0]));
      expect(newState.over).toBe(true);
    });

    it('moving into the cell the tail is vacating is legal', () => {
      // 3-segment snake moving right, then down, then left, then up.
      // On the final step the head re-enters (5,5), which was vacated by the tail
      // two steps earlier — so it must be legal, not a collision.
      const state3: SnakeState = {
        snake: [
          { x: 5, y: 5 },
          { x: 4, y: 5 },
          { x: 3, y: 5 },
        ],
        food: { x: 10, y: 10 },
        dir: 'right',
        nextDir: 'right',
        score: 0,
        apples: 0,
        over: false,
      };
      const r1 = step(state3, fixedRng([0])); // [(6,5), (5,5), (4,5)]
      const r1t: SnakeState = { ...r1, nextDir: 'down' };
      const r2 = step(r1t, fixedRng([0])); // [(6,6), (6,5), (5,5)]
      const r2t: SnakeState = { ...r2, nextDir: 'left' };
      const r3 = step(r2t, fixedRng([0])); // [(5,6), (6,6), (6,5)]
      const r3t: SnakeState = { ...r3, nextDir: 'up' };
      const r4 = step(r3t, fixedRng([0])); // [(5,5), (5,6), (6,6)] - (5,5) was vacated!
      expect(r4.over).toBe(false);
      expect(r4.snake[0]).toEqual({ x: 5, y: 5 });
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
      const state: SnakeState = {
        snake: Array.from({ length: COLS * ROWS }, (_, i) => ({
          x: i % COLS,
          y: Math.floor(i / COLS),
        })),
        food: { x: 0, y: 0 },
        dir: 'right',
        nextDir: 'right',
        score: 0,
        apples: 0,
        over: false,
      };
      expect(isWin(state)).toBe(true);
    });

    it('returns false when snake does not fill the board', () => {
      const state = initSnake(fixedRng([0]));
      expect(isWin(state)).toBe(false);
    });
  });

  describe('step returns same object when over is true', () => {
    it('does not modify state after game over', () => {
      const state: SnakeState = {
        snake: [{ x: 0, y: 10 }, { x: 1, y: 10 }, { x: 2, y: 10 }],
        food: { x: 5, y: 10 },
        dir: 'left',
        nextDir: 'left',
        score: 0,
        apples: 0,
        over: true,
      };
      const newState = step(state, fixedRng([0]));
      expect(newState).toBe(state);
    });
  });
});