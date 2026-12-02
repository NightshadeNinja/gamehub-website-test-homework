import type { GameAdapter } from './types';
import G2048 from './2048';
import GSnake from './snake';
import GMemoryMatch from './memory-match';

export const GAMES: GameAdapter[] = [
  G2048,
  GSnake,
  GMemoryMatch,
];

export const getGame = (id: string) => GAMES.find(g => g.id === id);

export const getActiveGames = () => GAMES;