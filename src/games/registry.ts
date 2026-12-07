import type { GameAdapter } from './types';
import G2048 from './2048';
import GSnake from './snake';
import GMemoryMatch from './memory-match';
import GRacing from './racing';
import GAimTrainer from './aim-trainer';

export const GAMES: GameAdapter[] = [
  G2048,
  GSnake,
  GMemoryMatch,
  GRacing,
  GAimTrainer,
];

export const getGame = (id: string) => GAMES.find(g => g.id === id);

export const getActiveGames = () => GAMES;