/**
 * Aim Trainer 遊戲邏輯核心
 * 獨立於 React，可在 Node.js / Vitest 中運行測試
 */

// 遊戲時間常數
export const GAME_DURATION = 30; // 秒
export const COUNTDOWN_DURATION = 3; // 秒

// 難度設定
export const DIFFICULTY_CONFIG = {
  easy: {
    minRadius: 35, maxRadius: 55,
    shrinkRate: 0.8, // px/sec
    minLifetime: 2.5, maxLifetime: 4.0, // 秒
    spawnDelay: 0,
    scoreMultiplier: 1,
    missPenalty: 50
  },
  normal: {
    minRadius: 25, maxRadius: 45,
    shrinkRate: 1.5,
    minLifetime: 1.8, maxLifetime: 3.0,
    spawnDelay: 0,
    scoreMultiplier: 1.5,
    missPenalty: 100
  },
  hard: {
    minRadius: 18, maxRadius: 35,
    shrinkRate: 2.5,
    minLifetime: 1.2, maxLifetime: 2.2,
    spawnDelay: 0,
    scoreMultiplier: 2.5,
    missPenalty: 200
  }
} as const;

// 連擊加成
export const COMBO_BONUS = [0, 0, 10, 25, 50, 100, 200, 350, 500, 750, 1000];

// 目標顏色 (霓虹色系)
export const TARGET_COLORS = [
  '#22d3ee', // cyan
  '#a855f7', // purple
  '#f472b6', // pink
  '#fbbf24', // amber
  '#34d399', // emerald
  '#fb923c', // orange
];

// 畫布邏輯尺寸
export const LOGICAL_W = 600;
export const LOGICAL_H = 450;

// 難度類型
export type Difficulty = keyof typeof DIFFICULTY_CONFIG;

// 遊戲狀態類型
export type GameStatus = 'idle' | 'countdown' | 'playing' | 'over';

// 目標介面
export interface Target {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  spawnTime: number;
  lifetime: number;
  shrinking: boolean;
  clicked: boolean;
}

// 遊戲狀態介面
export interface GameState {
  timeLeft: number;
  score: number;
  combo: number;
  maxCombo: number;
  hits: number;
  misses: number;
  reactionTimes: number[];
  target: Target | null;
  targetSpawnTime: number;
}

// 遊戲結束資訊
export interface AimTrainerEndInfo {
  score: number;
  durationSec: number;
  hits: number;
  misses: number;
  accuracy: number;
  avgReaction: number;
  maxCombo: number;
}

// 難度名稱對應
export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: '簡單',
  normal: '普通',
  hard: '困難'
};

/**
 * 產生隨機目標
 */
export function spawnTarget(difficulty: Difficulty, width = LOGICAL_W, height = LOGICAL_H): Target {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const margin = cfg.maxRadius + 20;
  const x = margin + Math.random() * (width - 2 * margin);
  const y = margin + Math.random() * (height - 2 * margin);
  const radius = cfg.minRadius + Math.random() * (cfg.maxRadius - cfg.minRadius);
  const color = TARGET_COLORS[Math.floor(Math.random() * TARGET_COLORS.length)];
  const lifetime = cfg.minLifetime + Math.random() * (cfg.maxLifetime - cfg.minLifetime);

  return {
    x, y,
    radius,
    maxRadius: radius,
    color,
    spawnTime: performance.now(),
    lifetime,
    shrinking: true,
    clicked: false
  };
}

/**
 * 更新目標狀態 (縮小、檢查過期)
 * 回傳是否過期 (需要判定為 miss)
 */
export function updateTarget(target: Target | null, dt: number, difficulty: Difficulty): { target: Target | null; expired: boolean } {
  if (!target || target.clicked) return { target, expired: false };

  const cfg = DIFFICULTY_CONFIG[difficulty];
  const elapsed = (performance.now() - target.spawnTime) / 1000;

  // 縮小
  if (target.shrinking) {
    target.radius -= cfg.shrinkRate * dt;
    if (target.radius <= cfg.minRadius * 0.3) {
      target.shrinking = false;
    }
  }

  // 檢查是否超過壽命
  if (elapsed >= target.lifetime) {
    return { target: { ...target, clicked: true }, expired: true };
  }

  return { target, expired: false };
}

/**
 * 檢查點擊是否命中目標
 */
export function checkHit(target: Target | null, clickX: number, clickY: number): boolean {
  if (!target || target.clicked) return false;

  const dx = clickX - target.x;
  const dy = clickY - target.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  return dist <= target.radius;
}

/**
 * 計算單次命中分數
 */
export function calculateHitScore(
  target: Target,
  reactionTimeMs: number,
  combo: number,
  difficulty: Difficulty
): number {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const baseScore = Math.floor(100 * cfg.scoreMultiplier);
  const comboBonus = COMBO_BONUS[Math.min(combo, COMBO_BONUS.length - 1)];
  const sizeBonus = Math.floor((target.maxRadius / cfg.maxRadius) * 50);
  const speedBonus = Math.max(0, Math.floor((1 - reactionTimeMs / 1000) * 100));
  return baseScore + comboBonus + sizeBonus + speedBonus;
}

/**
 * 計算準確率
 */
export function calculateAccuracy(hits: number, misses: number): number {
  const total = hits + misses;
  return total > 0 ? (hits / total) * 100 : 0;
}

/**
 * 計算平均反應時間
 */
export function calculateAvgReaction(reactionTimes: number[]): number {
  if (reactionTimes.length === 0) return 0;
  return reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length;
}

/**
 * 驗證分數合理性 (用於伺服器端驗證)
 */
export function validateScore(result: {
  score: number;
  hits: number;
  misses: number;
  accuracy: number;
  avgReaction: number;
  maxCombo: number;
}): { ok: boolean; reason?: string } {
  // 基本檢查
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }

  // 檢查命中/失誤數合理
  if (result.hits < 0 || result.misses < 0) {
    return { ok: false, reason: 'Hits and misses must be non-negative' };
  }

  // 檢查準確率範圍
  if (result.accuracy < 0 || result.accuracy > 100) {
    return { ok: false, reason: 'Invalid accuracy' };
  }

  // 檢查準確率與命中/失誤一致
  const expectedAccuracy = calculateAccuracy(result.hits, result.misses);
  if (Math.abs(result.accuracy - expectedAccuracy) > 0.5) {
    return { ok: false, reason: 'Accuracy does not match hits/misses' };
  }

  // 檢查反應時間合理範圍
  if (result.avgReaction < 50 || result.avgReaction > 3000) {
    return { ok: false, reason: 'Impossible average reaction time' };
  }

  // 檢查最大連擊不超過總命中數
  if (result.maxCombo > result.hits) {
    return { ok: false, reason: 'Max combo cannot exceed total hits' };
  }

  // 粗略上限檢查：30秒內理論最大分數
  // 假設每秒最多 3 次命中，每次最高分數約 1000 (含連擊加成)
  // 實際上很難達到，設定一個寬鬆上限
  const maxPossibleScore = 30 * 3 * 2000; // ~180000
  if (result.score > maxPossibleScore) {
    return { ok: false, reason: 'Score exceeds plausible maximum' };
  }

  return { ok: true };
}