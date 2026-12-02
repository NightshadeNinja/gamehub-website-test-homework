import { describe, it, expect } from 'vitest';
import {
  EMOJIS,
  PAIRS,
  newGame,
  isMatch,
  flip,
  isComplete,
  remaining,
  resolveMismatch,
  type Card,
  type MemoryState,
} from '../logic';

describe('Memory Match logic', () => {
  // Helper to create deterministic rng
  const fixedRng = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length];
  };

  describe('newGame', () => {
    it('produces 16 cards', () => {
      const state = newGame(fixedRng([0]));
      expect(state.cards).toHaveLength(16);
    });

    it('has 8 unique values each appearing exactly twice', () => {
      const state = newGame(fixedRng([0]));
      const counts = new Map<string, number>();
      for (const card of state.cards) {
        counts.set(card.value, (counts.get(card.value) || 0) + 1);
      }
      expect(counts.size).toBe(8);
      const valuesArray = Array.from(counts.values());
      for (const count of valuesArray) {
        expect(count).toBe(2);
      }
    });

    it('all cards start as hidden', () => {
      const state = newGame(fixedRng([0]));
      for (const card of state.cards) {
        expect(card.status).toBe('hidden');
      }
    });

    it('initializes selected, flips, matches to empty/zero', () => {
      const state = newGame(fixedRng([0]));
      expect(state.selected).toEqual([]);
      expect(state.flips).toBe(0);
      expect(state.matches).toBe(0);
    });

    it('is deterministic with fixed rng', () => {
      const seed = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
      const state1 = newGame(fixedRng(seed));
      const state2 = newGame(fixedRng(seed));
      expect(state1.cards.map((c) => c.value)).toEqual(state2.cards.map((c) => c.value));
    });

    it('uses all EMOJIS', () => {
      const state = newGame(fixedRng([0]));
      const values = new Set(state.cards.map((c) => c.value));
      for (const emoji of EMOJIS) {
        expect(values.has(emoji)).toBe(true);
      }
    });
  });

  describe('isMatch', () => {
    it('returns true for equal values', () => {
      const a: Card = { id: 0, value: '🍎', status: 'flipped' };
      const b: Card = { id: 1, value: '🍎', status: 'flipped' };
      expect(isMatch(a, b)).toBe(true);
    });

    it('returns false for unequal values', () => {
      const a: Card = { id: 0, value: '🍎', status: 'flipped' };
      const b: Card = { id: 1, value: '🍌', status: 'flipped' };
      expect(isMatch(a, b)).toBe(false);
    });
  });

  describe('flip', () => {
    const baseState = (cards: Card[]): MemoryState => ({
      cards,
      selected: [],
      flips: 0,
      matches: 0,
    });

    it('reveals a hidden card and increments flips', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'hidden' },
        { id: 1, value: '🍌', status: 'hidden' },
      ];
      const state = baseState(cards);
      const newState = flip(state, 0);
      expect(newState.cards[0].status).toBe('flipped');
      expect(newState.flips).toBe(1);
      expect(newState.selected).toEqual([0]);
    });

    it('does nothing on already-flipped card', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'flipped' },
        { id: 1, value: '🍌', status: 'hidden' },
      ];
      const state = baseState(cards);
      const newState = flip(state, 0);
      expect(newState).toEqual(state); // Should return equivalent state
      expect(newState.flips).toBe(0);
    });

    it('does nothing on matched card', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'matched' },
        { id: 1, value: '🍌', status: 'hidden' },
      ];
      const state = baseState(cards);
      const newState = flip(state, 0);
      expect(newState).toEqual(state);
      expect(newState.flips).toBe(0);
    });

    it('ignores third pick when two are already selected', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'flipped' },
        { id: 1, value: '🍌', status: 'flipped' },
        { id: 2, value: '🍎', status: 'hidden' },
      ];
      const state = { ...baseState(cards), selected: [0, 1], flips: 2 };
      const newState = flip(state, 2);
      expect(newState).toEqual(state);
    });

    it('matches two cards with same value', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'hidden' },
        { id: 1, value: '🍎', status: 'hidden' },
      ];
      let state = baseState(cards);
      state = flip(state, 0); // First card
      state = flip(state, 1); // Second card - match!
      expect(state.cards[0].status).toBe('matched');
      expect(state.cards[1].status).toBe('matched');
      expect(state.matches).toBe(1);
      expect(state.selected).toEqual([]);
    });

    it('does not match two cards with different values', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'hidden' },
        { id: 1, value: '🍌', status: 'hidden' },
      ];
      let state = baseState(cards);
      state = flip(state, 0);
      state = flip(state, 1);
      expect(state.cards[0].status).toBe('flipped');
      expect(state.cards[1].status).toBe('flipped');
      expect(state.matches).toBe(0);
      expect(state.selected).toEqual([0, 1]);
    });

    it('is pure - does not mutate input state', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'hidden' },
        { id: 1, value: '🍌', status: 'hidden' },
      ];
      const state = baseState(cards);
      const snapshot = JSON.stringify(state);
      flip(state, 0);
      expect(JSON.stringify(state)).toBe(snapshot);
    });
  });

  describe('isComplete', () => {
    it('returns false mid-game', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'matched' },
        { id: 1, value: '🍎', status: 'matched' },
        { id: 2, value: '🍌', status: 'hidden' },
        { id: 3, value: '🍌', status: 'hidden' },
      ];
      const state: MemoryState = { cards, selected: [], flips: 2, matches: 1 };
      expect(isComplete(state)).toBe(false);
    });

    it('returns true when all matched', () => {
      const cards: Card[] = EMOJIS.flatMap((emoji, i) => [
        { id: i * 2, value: emoji, status: 'matched' as const },
        { id: i * 2 + 1, value: emoji, status: 'matched' as const },
      ]);
      const state: MemoryState = { cards, selected: [], flips: 16, matches: PAIRS };
      expect(isComplete(state)).toBe(true);
    });
  });

  describe('remaining', () => {
    it('returns pairs minus matches', () => {
      const state: MemoryState = {
        cards: [],
        selected: [],
        flips: 0,
        matches: 3,
      };
      expect(remaining(state)).toBe(PAIRS - 3);
    });
  });

  describe('resolveMismatch', () => {
    it('flips mismatched cards back to hidden', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'flipped' },
        { id: 1, value: '🍌', status: 'flipped' },
      ];
      const state: MemoryState = { cards, selected: [0, 1], flips: 2, matches: 0 };
      const newState = resolveMismatch(state);
      expect(newState.cards[0].status).toBe('hidden');
      expect(newState.cards[1].status).toBe('hidden');
      expect(newState.selected).toEqual([]);
    });

    it('does nothing if cards match', () => {
      const cards: Card[] = [
        { id: 0, value: '🍎', status: 'flipped' },
        { id: 1, value: '🍎', status: 'flipped' },
      ];
      const state: MemoryState = { cards, selected: [0, 1], flips: 2, matches: 0 };
      const newState = resolveMismatch(state);
      expect(newState).toEqual(state);
    });

    it('does nothing if not exactly 2 selected', () => {
      const cards: Card[] = [{ id: 0, value: '🍎', status: 'flipped' }];
      const state: MemoryState = { cards, selected: [0], flips: 1, matches: 0 };
      const newState = resolveMismatch(state);
      expect(newState).toEqual(state);
    });
  });
});