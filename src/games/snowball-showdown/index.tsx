'use client';

import { useEffect, useRef } from 'react';
import type { GameAdapter, GameProps, GameResult } from '../types';

/**
 * Snowball Showdown (雪球對決) — self-contained Three.js game shipped
 * as a static page (public/snowball-showdown.html) and embedded here
 * in a full-width iframe.
 *
 * The game runs entirely inside the iframe (its own menu, difficulty,
 * avatars, progress). A small postMessage bridge reports each round's
 * final score to us, and we forward it to GameShell.onScore so it is
 * stored in the site's Supabase leaderboard like every other game.
 */

interface BridgeMessage {
  type: 'snowball-showdown:score';
  score: number;
  hits: number;
  knockouts: number;
  bestStreak: number;
  won: boolean;
  mode: string;
  wave: number;
}

function isBridgeMessage(data: unknown): data is BridgeMessage {
  if (typeof data !== 'object' || data === null) return false;
  const d = data as Record<string, unknown>;
  return (
    d.type === 'snowball-showdown:score' &&
    typeof d.score === 'number' &&
    Number.isFinite(d.score)
  );
}

const MAX_PLAUSIBLE_SCORE = 100000; // boss win + long FFA streaks

function GameSnowballShowdown({ user, onScore }: GameProps) {
  const onScoreRef = useRef(onScore);
  onScoreRef.current = onScore;

  useEffect(() => {
    const iframe = document.getElementById(
      'snowball-showdown-frame'
    ) as HTMLIFrameElement | null;
    if (iframe) {
      iframe.contentWindow?.postMessage(
        {
          type: 'snowball-showdown:config',
          nick: user.username,
        },
        window.location.origin
      );
    }

    const onMessage = (e: MessageEvent) => {
      // Only accept messages from our own embedded game.
      if (e.origin !== window.location.origin) return;
      const source = e.source as Window | null;
      if (!source || source !== iframe?.contentWindow) return;
      if (!isBridgeMessage(e.data)) return;

      const result: GameResult = {
        score: e.data.score,
        metadata: {
          hits: e.data.hits,
          knockouts: e.data.knockouts,
          bestStreak: e.data.bestStreak,
          won: e.data.won,
          mode: e.data.mode,
          wave: e.data.wave,
        },
      };
      onScoreRef.current(result);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [user.username]);

  return (
    <div className="overflow-hidden rounded-xl border">
      <iframe
        id="snowball-showdown-frame"
        src="/snowball-showdown.html"
        title="雪球對決"
        className="block h-[78vh] min-h-[560px] w-full border-0"
        allow="fullscreen"
      />
    </div>
  );
}

const GSnowballShowdown: GameAdapter = {
  id: 'snowball-showdown',
  name: '雪球對決',
  description: '3D 封閉競技場與 AI 互丟雪球：挖雪、蓋牆、滑鏟、暴風雪中求生',
  icon: '❄️',
  category: 'action',
  Component: GameSnowballShowdown,
  validate: (result) => {
    if (result.score <= 0 || result.score > MAX_PLAUSIBLE_SCORE) {
      return { ok: false, reason: 'Score out of plausible range' };
    }
    const meta = result.metadata ?? {};
    const hits = meta.hits;
    const knockouts = meta.knockouts;
    if (
      typeof hits !== 'number' ||
      typeof knockouts !== 'number' ||
      hits < 0 ||
      knockouts < 0 ||
      knockouts > hits
    ) {
      return { ok: false, reason: 'Invalid round metadata' };
    }
    return { ok: true };
  },
};

export default GSnowballShowdown;
