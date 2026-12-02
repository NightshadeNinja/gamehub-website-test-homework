import type { ComponentType } from 'react';

export interface GameResult {
  score: number;
  durationSec?: number;
  metadata?: Record<string, unknown>;
}

export interface GameProps {
  user: { id: string; username: string };
  onScore: (result: GameResult) => void;
}

export type GameValidator = (result: GameResult) => { ok: boolean; reason?: string };

export interface GameAdapter {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  Component: ComponentType<GameProps>;
  validate?: GameValidator;
}