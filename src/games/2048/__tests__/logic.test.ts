import { describe, it, expect } from 'vitest';
import {
  newBoard,
  emptyBoard,
  cloneBoard,
  move,
  canMove,
  hasWon,
  isGameOver,
  getMaxTile,
  addRandomTile,
  SIZE,
  type Board,
} from '../logic';

const full = (values: number[]): Board => {
  const board: Board = [];
  for (let y = 0; y < SIZE; y++) board.push(values.slice(y * SIZE, y * SIZE + SIZE));
  return board;
};

describe('2048 logic', () => {
  describe('newBoard / emptyBoard', () => {
    it('creates a 4x4 board with exactly two starting tiles', () => {
      const board = newBoard();
      expect(board).toHaveLength(SIZE);
      board.forEach(row => expect(row).toHaveLength(SIZE));

      const tiles = board.flat().filter(v => v !== 0);
      expect(tiles).toHaveLength(2);
      tiles.forEach(t => expect([2, 4]).toContain(t));
    });

    it('emptyBoard is all zeros', () => {
      expect(emptyBoard().flat().every(v => v === 0)).toBe(true);
    });
  });

  describe('cloneBoard', () => {
    it('produces an independent copy', () => {
      const board = newBoard();
      const copy = cloneBoard(board);
      copy[0][0] = 999;
      expect(board[0][0]).not.toBe(999);
    });
  });

  describe('move - horizontal', () => {
    it('merges a pair and slides left', () => {
      const board = full([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const { board: next, score, moved } = move(board, 'left');
      expect(next[0]).toEqual([4, 0, 0, 0]);
      expect(score).toBe(4);
      expect(moved).toBe(true);
    });

    it('never merges the same tile twice in one move', () => {
      const board = full([2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const { board: next, score } = move(board, 'left');
      expect(next[0]).toEqual([4, 4, 0, 0]);
      expect(score).toBe(8);
    });

    it('slides right', () => {
      const board = full([0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const { board: next, score } = move(board, 'right');
      expect(next[0]).toEqual([0, 0, 0, 4]);
      expect(score).toBe(4);
    });

    it('compresses tiles across gaps', () => {
      const board = full([2, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const { board: next, score } = move(board, 'left');
      expect(next[0]).toEqual([4, 0, 0, 0]);
      expect(score).toBe(4);
    });

    it('reports moved=false when nothing changes', () => {
      const board = full([2, 4, 8, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(move(board, 'left').moved).toBe(false);
    });
  });

  describe('move - vertical', () => {
    it('slides and merges up', () => {
      const board = full([2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const { board: next, score } = move(board, 'up');
      expect(next[0][0]).toBe(4);
      expect(next[1][0]).toBe(0);
      expect(score).toBe(4);
    });

    it('slides and merges down', () => {
      const board = full([0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0]);
      const { board: next, score } = move(board, 'down');
      expect(next[3][0]).toBe(4);
      expect(next[2][0]).toBe(0);
      expect(score).toBe(4);
    });
  });

  describe('purity', () => {
    it('does not mutate the input board', () => {
      const board = full([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const snapshot = cloneBoard(board);
      move(board, 'left');
      expect(board).toEqual(snapshot);
    });
  });

  describe('canMove', () => {
    it('true when an empty cell exists', () => {
      expect(canMove(emptyBoard())).toBe(true);
    });

    it('true when a horizontal merge is available', () => {
      expect(canMove(full([2, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2, 4, 8, 16, 32]))).toBe(true);
    });

    it('true when a vertical merge is available', () => {
      expect(canMove(full([2, 4, 8, 16, 2, 32, 64, 128, 256, 512, 1024, 2, 4, 8, 16, 32]))).toBe(true);
    });

    it('false when full and no merge possible', () => {
      expect(canMove(full([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]))).toBe(false);
    });
  });

  describe('hasWon', () => {
    it('true at exactly 2048', () => {
      expect(hasWon(full([2048, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(true);
    });

    it('true above 2048', () => {
      expect(hasWon(full([4096, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(true);
    });

    it('false below 2048', () => {
      expect(hasWon(full([1024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
    });
  });

  describe('isGameOver', () => {
    it('true when board is full with no merges', () => {
      expect(isGameOver(full([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]))).toBe(true);
    });

    it('false while moves remain', () => {
      expect(isGameOver(newBoard())).toBe(false);
    });

    it('stays false even with 2048 present (win is not game over)', () => {
      expect(isGameOver(full([2048, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
    });
  });

  describe('getMaxTile', () => {
    it('returns the largest value', () => {
      expect(getMaxTile(full([2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 0, 0, 0, 0]))).toBe(4096);
    });

    it('returns 0 for an empty board', () => {
      expect(getMaxTile(emptyBoard())).toBe(0);
    });
  });

  describe('addRandomTile', () => {
    it('adds exactly one tile and leaves the input untouched', () => {
      const board = emptyBoard();
      const next = addRandomTile(board, () => 0);
      expect(board.flat().filter(v => v !== 0)).toHaveLength(0);
      expect(next.flat().filter(v => v !== 0)).toHaveLength(1);
    });

    it('returns an unchanged copy when the board is full', () => {
      const board = full([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]);
      const next = addRandomTile(board, () => 0.5);
      expect(next).toEqual(board);
      expect(next).not.toBe(board);
    });
  });

  describe('score accumulation', () => {
    it('adds only the value of newly created tiles', () => {
      const board = full([2, 2, 4, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const first = move(board, 'left');
      expect(first.score).toBe(12); // 4 + 8
      expect(first.board[0]).toEqual([4, 8, 0, 0]);

      const second = move(first.board, 'left');
      expect(second.score).toBe(0);
      expect(second.moved).toBe(false);
    });

    it('every merge score is a multiple of 4', () => {
      const board = full([4, 4, 8, 8, 16, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const { score } = move(board, 'left');
      expect(score % 4).toBe(0);
    });
  });
});