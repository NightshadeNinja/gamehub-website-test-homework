export type CardStatus = 'hidden' | 'flipped' | 'matched';

export interface Card {
  id: number;
  value: string;
  status: CardStatus;
}

export interface MemoryState {
  cards: Card[];
  selected: number[];
  flips: number;
  matches: number;
}

export const EMOJIS = ['🍎', '🍌', '🍇', '🍊', '🍓', '🥝', '🍑', '🍒'];
export const PAIRS = EMOJIS.length;

/**
 * Fisher-Yates shuffle with injectable rng for determinism.
 * Returns a new array (does not mutate input).
 */
function shuffle<T>(array: T[], rng: () => number = Math.random): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function newGame(rng: () => number = Math.random): MemoryState {
  const values = shuffle([...EMOJIS, ...EMOJIS], rng);
  const cards: Card[] = values.map((value, id) => ({
    id,
    value,
    status: 'hidden' as CardStatus,
  }));
  return {
    cards,
    selected: [],
    flips: 0,
    matches: 0,
  };
}

export function isMatch(a: Card, b: Card): boolean {
  return a.value === b.value;
}

export function isComplete(state: MemoryState): boolean {
  return state.matches === PAIRS;
}

export function remaining(state: MemoryState): number {
  return PAIRS - state.matches;
}

/**
 * Flip a card. Pure function - returns a new state.
 * Rules:
 * - Ignore clicks on matched or already-flipped cards
 * - Ignore a third simultaneous pick (when 2 are already selected)
 * - Push clicked card to selected
 * - Once two are selected:
 *   - If match: both become 'matched', matches++
 *   - If no match: both stay 'flipped' (hook will resolve them back after delay)
 * - flips counts card reveals only
 */
export function flip(state: MemoryState, cardId: number): MemoryState {
  const card = state.cards.find((c) => c.id === cardId);
  if (!card) return state;
  if (card.status !== 'hidden') return state;
  if (state.selected.length >= 2) return state;

  const newCards = state.cards.map((c) =>
    c.id === cardId ? { ...c, status: 'flipped' as CardStatus } : c
  );
  const newSelected = [...state.selected, cardId];
  const newFlips = state.flips + 1;

  if (newSelected.length === 2) {
    const [firstId, secondId] = newSelected;
    const firstCard = newCards.find((c) => c.id === firstId)!;
    const secondCard = newCards.find((c) => c.id === secondId)!;

    if (isMatch(firstCard, secondCard)) {
      // Matched pair
      const matchedCards = newCards.map((c) =>
        c.id === firstId || c.id === secondId
          ? { ...c, status: 'matched' as CardStatus }
          : c
      );
      return {
        cards: matchedCards,
        selected: [],
        flips: newFlips,
        matches: state.matches + 1,
      };
    } else {
      // Mismatch - keep them flipped, hook will resolve back to hidden
      return {
        cards: newCards,
        selected: newSelected,
        flips: newFlips,
        matches: state.matches,
      };
    }
  }

  return {
    cards: newCards,
    selected: newSelected,
    flips: newFlips,
    matches: state.matches,
  };
}

/**
 * Resolve mismatched cards back to hidden.
 * Called by the hook after a delay.
 */
export function resolveMismatch(state: MemoryState): MemoryState {
  if (state.selected.length !== 2) return state;
  const [firstId, secondId] = state.selected;
  const firstCard = state.cards.find((c) => c.id === firstId)!;
  const secondCard = state.cards.find((c) => c.id === secondId)!;

  if (isMatch(firstCard, secondCard)) return state;

  const newCards = state.cards.map((c) =>
    c.id === firstId || c.id === secondId ? { ...c, status: 'hidden' as CardStatus } : c
  );
  return {
    cards: newCards,
    selected: [],
    flips: state.flips,
    matches: state.matches,
  };
}