/**
 * Snowball Fight 遊戲邏輯核心
 * Roblox 風格 - 封閉場地，挖雪球丟 AI 對手
 * 獨立於 React，可在 Node.js / Vitest 中運行測試
 */

// 遊戲常數
export const GAME_DURATION = 90; // 秒
export const COUNTDOWN_DURATION = 3; // 倒數秒數
export const ARENA_SIZE = 400; // 邏輯畫布大小 (正方形)
export const PLAYER_RADIUS = 16;
export const SNOWBALL_RADIUS = 8;
export const SNOWBALL_SPEED = 400; // px/sec
export const PLAYER_SPEED = 200; // px/sec
export const DIG_SPEED = 30; // 雪球/秒 (挖雪速度)
export const MAX_SNOWBALLS = 10; // 最大攜帶雪球數
export const THROW_COOLDOWN = 0.4; // 秒
export const AI_THROW_COOLDOWN = 1.2; // 秒
export const AI_REACTION_DELAY = 0.3; // 秒
export const AI_ACCURACY = 0.65; // AI 命中率基準
export const SNOW_PILE_RADIUS = 60; // 雪堆半徑
export const SNOW_PILE_MAX = 100; // 雪堆最大雪量
export const SNOW_PILE_REGEN = 15; // 雪堆再生速度 (雪球/秒)
export const HIT_STUN = 0.5; // 被擊中暈眩時間 (秒)
export const KNOCKBACK_FORCE = 80; // 擊退力度
export const WIN_SCORE = 10; // 勝利分數

// 難度設定
export const DIFFICULTY_CONFIG = {
  easy: {
    aiAccuracy: 0.45,
    aiThrowCooldown: 1.8,
    aiReactionDelay: 0.5,
    aiSpeedMult: 0.7,
    playerHealth: 3,
    aiHealth: 2,
  },
  normal: {
    aiAccuracy: 0.65,
    aiThrowCooldown: 1.2,
    aiReactionDelay: 0.3,
    aiSpeedMult: 1.0,
    playerHealth: 3,
    aiHealth: 3,
  },
  hard: {
    aiAccuracy: 0.82,
    aiThrowCooldown: 0.8,
    aiReactionDelay: 0.15,
    aiSpeedMult: 1.3,
    playerHealth: 2,
    aiHealth: 4,
  }
} as const;

// 難度類型
export type Difficulty = keyof typeof DIFFICULTY_CONFIG;

// 遊戲狀態類型
export type GameStatus = 'idle' | 'countdown' | 'playing' | 'over';

// 實體介面
export interface Entity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

// 玩家介面
export interface Player extends Entity {
  health: number;
  maxHealth: number;
  snowballs: number;
  maxSnowballs: number;
  throwCooldown: number;
  stunTimer: number;
  knockbackVx: number;
  knockbackVy: number;
  facing: number; // 角度 (弧度)
  isDigging: boolean;
  digProgress: number; // 0-1
  score: number;
}

// 雪球介面
export interface Snowball extends Entity {
  owner: 'player' | 'ai';
  active: boolean;
  lifeTime: number;
}

// 雪堆介面
export interface SnowPile {
  x: number;
  y: number;
  radius: number;
  snowAmount: number;
  maxSnow: number;
  regenTimer: number;
}

// 遊戲狀態介面
export interface GameState {
  timeLeft: number;
  player: Player;
  ai: Player;
  snowballs: Snowball[];
  snowPiles: SnowPile[];
  particles: Particle[];
  screenShake: number;
}

// 粒子介面
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  type: 'snow' | 'spark' | 'hit';
}

// 遊戲結束資訊
export interface SnowballFightEndInfo {
  score: number;
  durationSec: number;
  playerScore: number;
  aiScore: number;
  playerHits: number;
  aiHits: number;
  snowballsThrown: number;
  snowballsHit: number;
  accuracy: number;
  difficulty: Difficulty;
  won: boolean;
}

// 難度名稱對應
export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: '簡單',
  normal: '普通',
  hard: '困難'
};

// 畫布邏輯尺寸 (正方形場地)
export const LOGICAL_W = ARENA_SIZE;
export const LOGICAL_H = ARENA_SIZE;

/**
 * 產生隨機角度
 */
export function randomAngle(): number {
  return Math.random() * Math.PI * 2;
}

/**
 * 角度轉向量
 */
export function angleToVector(angle: number): { x: number; y: number } {
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

/**
 * 向量轉角度
 */
export function vectorToAngle(vx: number, vy: number): number {
  return Math.atan2(vy, vx);
}

/**
 * 距離計算
 */
export function distance(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * 夾取數值
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * 線性插值
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 初始化玩家
 */
export function createPlayer(
  x: number,
  y: number,
  color: string,
  difficulty: Difficulty,
  isAI: boolean
): Player {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: PLAYER_RADIUS,
    color,
    health: isAI ? cfg.aiHealth : cfg.playerHealth,
    maxHealth: isAI ? cfg.aiHealth : cfg.playerHealth,
    snowballs: 0,
    maxSnowballs: MAX_SNOWBALLS,
    throwCooldown: 0,
    stunTimer: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    facing: isAI ? Math.PI : 0,
    isDigging: false,
    digProgress: 0,
    score: 0,
  };
}

/**
 * 初始化雪堆
 */
export function createSnowPiles(): SnowPile[] {
  const piles: SnowPile[] = [];
  const positions = [
    { x: ARENA_SIZE * 0.2, y: ARENA_SIZE * 0.2 },
    { x: ARENA_SIZE * 0.8, y: ARENA_SIZE * 0.2 },
    { x: ARENA_SIZE * 0.2, y: ARENA_SIZE * 0.8 },
    { x: ARENA_SIZE * 0.8, y: ARENA_SIZE * 0.8 },
    { x: ARENA_SIZE * 0.5, y: ARENA_SIZE * 0.5 },
  ];

  for (const pos of positions) {
    piles.push({
      x: pos.x,
      y: pos.y,
      radius: SNOW_PILE_RADIUS,
      snowAmount: SNOW_PILE_MAX,
      maxSnow: SNOW_PILE_MAX,
      regenTimer: 0,
    });
  }
  return piles;
}

/**
 * 初始化遊戲狀態
 */
export function createInitialState(difficulty: Difficulty): GameState {
  const player = createPlayer(
    ARENA_SIZE * 0.25,
    ARENA_SIZE * 0.5,
    '#3b82f6', // 藍色玩家
    difficulty,
    false
  );

  const ai = createPlayer(
    ARENA_SIZE * 0.75,
    ARENA_SIZE * 0.5,
    '#ef4444', // 紅色 AI
    difficulty,
    true
  );

  return {
    timeLeft: GAME_DURATION,
    player,
    ai,
    snowballs: [],
    snowPiles: createSnowPiles(),
    particles: [],
    screenShake: 0,
  };
}

/**
 * 更新玩家移動
 */
export function updatePlayerMovement(
  player: Player,
  input: { up: boolean; down: boolean; left: boolean; right: boolean },
  dt: number,
  difficulty: Difficulty,
  isAI: boolean
) {
  if (player.stunTimer > 0 || player.health <= 0) {
    player.vx = 0;
    player.vy = 0;
    return;
  }

  const cfg = DIFFICULTY_CONFIG[difficulty];
  const speed = PLAYER_SPEED * (isAI ? cfg.aiSpeedMult : 1);

  let moveX = 0;
  let moveY = 0;

  if (input.left) moveX -= 1;
  if (input.right) moveX += 1;
  if (input.up) moveY -= 1;
  if (input.down) moveY += 1;

  // 正規化對角線移動
  if (moveX !== 0 && moveY !== 0) {
    const len = Math.sqrt(moveX * moveX + moveY * moveY);
    moveX /= len;
    moveY /= len;
  }

  // 更新朝向
  if (moveX !== 0 || moveY !== 0) {
    player.facing = Math.atan2(moveY, moveX);
  }

  player.vx = moveX * speed;
  player.vy = moveY * speed;
}

/**
 * AI 輸入邏輯
 */
export function getAIInput(
  ai: Player,
  player: Player,
  snowballs: Snowball[],
  snowPiles: SnowPile[],
  dt: number,
  difficulty: Difficulty
): { up: boolean; down: boolean; left: boolean; right: boolean; throwDir?: number; dig: boolean } {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const input = { up: false, down: false, left: false, right: false, dig: false };

  if (ai.stunTimer > 0 || ai.health <= 0) {
    return input;
  }

  // 尋找最近的雪堆
  let nearestPile: SnowPile | null = null;
  let nearestDist = Infinity;
  for (const pile of snowPiles) {
    if (pile.snowAmount > 0) {
      const d = distance(ai.x, ai.y, pile.x, pile.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestPile = pile;
      }
    }
  }

  // 尋找最近的雪球威脅
  let threatSnowball: Snowball | null = null;
  let threatDist = Infinity;
  for (const sb of snowballs) {
    if (sb.active && sb.owner === 'player') {
      // 預測雪球未來位置
      const futureX = sb.x + sb.vx * 0.5;
      const futureY = sb.y + sb.vy * 0.5;
      const d = distance(ai.x, ai.y, futureX, futureY);
      if (d < threatDist && d < 150) {
        threatDist = d;
        threatSnowball = sb;
      }
    }
  }

  // 閃避邏輯
  if (threatSnowball && Math.random() < cfg.aiAccuracy * 0.8) {
    // 垂直於雪球方向移動
    const awayAngle = Math.atan2(ai.y - threatSnowball.y, ai.x - threatSnowball.x);
    const avoidX = Math.cos(awayAngle);
    const avoidY = Math.sin(awayAngle);
    input.left = avoidX < -0.3;
    input.right = avoidX > 0.3;
    input.up = avoidY < -0.3;
    input.down = avoidY > 0.3;
    return input;
  }

  // 如果有雪球且能丟，嘗試攻擊
  if (ai.snowballs > 0 && ai.throwCooldown <= 0) {
    const dx = player.x - ai.x;
    const dy = player.y - ai.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 300 && Math.random() < cfg.aiAccuracy) {
      // 預測玩家位置
      const leadTime = dist / SNOWBALL_SPEED;
      const predX = player.x + player.vx * leadTime;
      const predY = player.y + player.vy * leadTime;
      const throwAngle = Math.atan2(predY - ai.y, predX - ai.x);

      // 加入一些隨機誤差
      const error = (Math.random() - 0.5) * 0.4 * (1 - cfg.aiAccuracy);
      return {
        ...input,
        throwDir: throwAngle + error,
      };
    }
  }

  // 需要挖雪球
  if (ai.snowballs < 3 && nearestPile) {
    const dx = nearestPile.x - ai.x;
    const dy = nearestPile.y - ai.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < nearestPile.radius + ai.radius + 10) {
      input.dig = true;
      return input;
    }

    // 移動向雪堆
    input.left = dx < -5;
    input.right = dx > 5;
    input.up = dy < -5;
    input.down = dy > 5;
    return input;
  }

  // 預設：靠近玩家但保持距離
  const dx = player.x - ai.x;
  const dy = player.y - ai.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  const idealDist = 180;
  if (dist > idealDist + 30) {
    input.left = dx < -5;
    input.right = dx > 5;
    input.up = dy < -5;
    input.down = dy > 5;
  } else if (dist < idealDist - 30) {
    input.left = dx > 5;
    input.right = dx < -5;
    input.up = dy > 5;
    input.down = dy < -5;
  } else {
    // 圍繞移動
    const angle = Math.atan2(dy, dx) + Math.PI / 2;
    input.left = Math.cos(angle) < -0.3;
    input.right = Math.cos(angle) > 0.3;
    input.up = Math.sin(angle) < -0.3;
    input.down = Math.sin(angle) > 0.3;
  }

  return input;
}

/**
 * 丟雪球
 */
export function throwSnowball(
  player: Player,
  angle: number,
  owner: 'player' | 'ai',
  state: GameState
): boolean {
  if (player.snowballs <= 0 || player.throwCooldown > 0 || player.stunTimer > 0) {
    return false;
  }

  const vec = angleToVector(angle);
  const startX = player.x + vec.x * (player.radius + SNOWBALL_RADIUS + 2);
  const startY = player.y + vec.y * (player.radius + SNOWBALL_RADIUS + 2);

  // 邊界檢查
  if (startX < SNOWBALL_RADIUS || startX > ARENA_SIZE - SNOWBALL_RADIUS ||
      startY < SNOWBALL_RADIUS || startY > ARENA_SIZE - SNOWBALL_RADIUS) {
    return false;
  }

  state.snowballs.push({
    x: startX,
    y: startY,
    vx: vec.x * SNOWBALL_SPEED,
    vy: vec.y * SNOWBALL_SPEED,
    radius: SNOWBALL_RADIUS,
    color: owner === 'player' ? '#3b82f6' : '#ef4444',
    owner,
    active: true,
    lifeTime: 3, // 3秒後消失
  });

  player.snowballs--;
  player.throwCooldown = THROW_COOLDOWN;
  player.facing = angle;

  // 擊退效果
  player.knockbackVx -= vec.x * KNOCKBACK_FORCE * 0.3;
  player.knockbackVy -= vec.y * KNOCKBACK_FORCE * 0.3;

  // 產生粒子
  for (let i = 0; i < 5; i++) {
    const pAngle = angle + (Math.random() - 0.5) * 1.0;
    const pSpeed = 50 + Math.random() * 100;
    state.particles.push({
      x: startX,
      y: startY,
      vx: Math.cos(pAngle) * pSpeed,
      vy: Math.sin(pAngle) * pSpeed,
      radius: 3 + Math.random() * 3,
      color: owner === 'player' ? '#93c5fd' : '#fca5a5',
      life: 0.5,
      maxLife: 0.5,
      type: 'snow',
    });
  }

  return true;
}

/**
 * 挖雪球
 */
export function digSnowball(player: Player, snowPiles: SnowPile[], dt: number, state: GameState): boolean {
  if (player.snowballs >= player.maxSnowballs) return false;
  if (player.stunTimer > 0) return false;

  // 尋找範圍內的雪堆
  for (const pile of snowPiles) {
    if (pile.snowAmount <= 0) continue;

    const d = distance(player.x, player.y, pile.x, pile.y);
    if (d < pile.radius + player.radius + 5) {
      player.isDigging = true;
      player.digProgress += dt * DIG_SPEED / 10; // 正規化進度

      // 產生挖雪粒子
      if (Math.random() < 0.3) {
        const angle = randomAngle();
        state.particles.push({
          x: player.x + Math.cos(angle) * (player.radius + 5),
          y: player.y + Math.sin(angle) * (player.radius + 5),
          vx: Math.cos(angle) * 30,
          vy: Math.sin(angle) * 30,
          radius: 2 + Math.random() * 2,
          color: '#ffffff',
          life: 0.4,
          maxLife: 0.4,
          type: 'snow',
        });
      }

      if (player.digProgress >= 1) {
        player.snowballs = Math.min(player.maxSnowballs, player.snowballs + 1);
        pile.snowAmount = Math.max(0, pile.snowAmount - 1);
        player.digProgress = 0;

        // 完成挖掘粒子
        for (let i = 0; i < 8; i++) {
          const angle = randomAngle();
          state.particles.push({
            x: player.x,
            y: player.y,
            vx: Math.cos(angle) * (50 + Math.random() * 100),
            vy: Math.sin(angle) * (50 + Math.random() * 100),
            radius: 3 + Math.random() * 3,
            color: '#e0e7ff',
            life: 0.6,
            maxLife: 0.6,
            type: 'spark',
          });
        }
      }
      return true;
    }
  }

  player.isDigging = false;
  player.digProgress = 0;
  return false;
}

/**
 * 更新雪球物理
 */
export function updateSnowballs(snowballs: Snowball[], dt: number, state: GameState) {
  for (let i = snowballs.length - 1; i >= 0; i--) {
    const sb = snowballs[i];
    if (!sb.active) continue;

    sb.x += sb.vx * dt;
    sb.y += sb.vy * dt;
    sb.lifeTime -= dt;

    // 邊界碰撞 - 反彈
    let bounced = false;
    if (sb.x - sb.radius < 0) {
      sb.x = sb.radius;
      sb.vx = Math.abs(sb.vx) * 0.6;
      bounced = true;
    } else if (sb.x + sb.radius > ARENA_SIZE) {
      sb.x = ARENA_SIZE - sb.radius;
      sb.vx = -Math.abs(sb.vx) * 0.6;
      bounced = true;
    }
    if (sb.y - sb.radius < 0) {
      sb.y = sb.radius;
      sb.vy = Math.abs(sb.vy) * 0.6;
      bounced = true;
    } else if (sb.y + sb.radius > ARENA_SIZE) {
      sb.y = ARENA_SIZE - sb.radius;
      sb.vy = -Math.abs(sb.vy) * 0.6;
      bounced = true;
    }

    if (bounced) {
      // 反彈粒子
      for (let j = 0; j < 3; j++) {
        state.particles.push({
          x: sb.x,
          y: sb.y,
          vx: (Math.random() - 0.5) * 100,
          vy: (Math.random() - 0.5) * 100,
          radius: 2 + Math.random() * 2,
          color: sb.color,
          life: 0.3,
          maxLife: 0.3,
          type: 'snow',
        });
      }
    }

    // 生命結束
    if (sb.lifeTime <= 0) {
      sb.active = false;
    }
  }

  // 清理非活動雪球
  for (let i = snowballs.length - 1; i >= 0; i--) {
    if (!snowballs[i].active) {
      snowballs.splice(i, 1);
    }
  }
}

/**
 * 檢查雪球擊中
 */
export function checkSnowballCollisions(state: GameState): { playerHit: boolean; aiHit: boolean } {
  let playerHit = false;
  let aiHit = false;

  for (const sb of state.snowballs) {
    if (!sb.active) continue;

    if (sb.owner === 'player') {
      // 檢查擊中 AI
      const d = distance(sb.x, sb.y, state.ai.x, state.ai.y);
      if (d < sb.radius + state.ai.radius && state.ai.stunTimer <= 0 && state.ai.health > 0) {
        sb.active = false;
        state.ai.health = Math.max(0, state.ai.health - 1);
        state.ai.stunTimer = HIT_STUN;
        state.player.score += 1;
        aiHit = true;

        // 擊中效果
        state.screenShake = 0.3;
        const knockbackAngle = Math.atan2(state.ai.y - sb.y, state.ai.x - sb.x);
        state.ai.knockbackVx += Math.cos(knockbackAngle) * KNOCKBACK_FORCE;
        state.ai.knockbackVy += Math.sin(knockbackAngle) * KNOCKBACK_FORCE;

        // 擊中粒子
        for (let i = 0; i < 15; i++) {
          const angle = randomAngle();
          const speed = 80 + Math.random() * 150;
          state.particles.push({
            x: sb.x,
            y: sb.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 3 + Math.random() * 4,
            color: '#fca5a5',
            life: 0.8,
            maxLife: 0.8,
            type: 'hit',
          });
        }
      }
    } else {
      // 檢查擊中玩家
      const d = distance(sb.x, sb.y, state.player.x, state.player.y);
      if (d < sb.radius + state.player.radius && state.player.stunTimer <= 0 && state.player.health > 0) {
        sb.active = false;
        state.player.health = Math.max(0, state.player.health - 1);
        state.player.stunTimer = HIT_STUN;
        state.ai.score += 1;
        playerHit = true;

        // 擊中效果
        state.screenShake = 0.3;
        const knockbackAngle = Math.atan2(state.player.y - sb.y, state.player.x - sb.x);
        state.player.knockbackVx += Math.cos(knockbackAngle) * KNOCKBACK_FORCE;
        state.player.knockbackVy += Math.sin(knockbackAngle) * KNOCKBACK_FORCE;

        // 擊中粒子
        for (let i = 0; i < 15; i++) {
          const angle = randomAngle();
          const speed = 80 + Math.random() * 150;
          state.particles.push({
            x: sb.x,
            y: sb.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 3 + Math.random() * 4,
            color: '#93c5fd',
            life: 0.8,
            maxLife: 0.8,
            type: 'hit',
          });
        }
      }
    }
  }

  return { playerHit, aiHit };
}

/**
 * 更新玩家物理
 */
export function updatePlayerPhysics(player: Player, dt: number) {
  // 應用擊退
  if (player.knockbackVx !== 0 || player.knockbackVy !== 0) {
    player.x += player.knockbackVx * dt;
    player.y += player.knockbackVy * dt;
    player.knockbackVx *= Math.pow(0.1, dt); // 快速衰減
    player.knockbackVy *= Math.pow(0.1, dt);

    if (Math.abs(player.knockbackVx) < 1) player.knockbackVx = 0;
    if (Math.abs(player.knockbackVy) < 1) player.knockbackVy = 0;
  }

  // 應用正常移動
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // 邊界限制
  const margin = player.radius;
  player.x = clamp(player.x, margin, ARENA_SIZE - margin);
  player.y = clamp(player.y, margin, ARENA_SIZE - margin);

  // 更新冷卻
  if (player.throwCooldown > 0) {
    player.throwCooldown -= dt;
  }
  if (player.stunTimer > 0) {
    player.stunTimer -= dt;
  }
}

/**
 * 更新雪堆再生
 */
export function updateSnowPiles(snowPiles: SnowPile[], dt: number) {
  for (const pile of snowPiles) {
    if (pile.snowAmount < pile.maxSnow) {
      pile.regenTimer += dt;
      if (pile.regenTimer >= 1 / SNOW_PILE_REGEN) {
        pile.snowAmount = Math.min(pile.maxSnow, pile.snowAmount + 1);
        pile.regenTimer = 0;
      }
    }
  }
}

/**
 * 更新粒子
 */
export function updateParticles(particles: Particle[], dt: number) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 50 * dt; // 重力
    p.life -= dt;
    p.vx *= Math.pow(0.95, dt);
    p.vy *= Math.pow(0.95, dt);

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

/**
 * 更新畫面震動
 */
export function updateScreenShake(state: GameState, dt: number) {
  if (state.screenShake > 0) {
    state.screenShake -= dt * 3;
    if (state.screenShake < 0) state.screenShake = 0;
  }
}

/**
 * 檢查勝利條件
 */
export function checkWinCondition(state: GameState): { gameOver: boolean; winner: 'player' | 'ai' | 'draw' | null } {
  if (state.player.health <= 0 && state.ai.health <= 0) {
    return { gameOver: true, winner: state.player.score >= state.ai.score ? 'player' : 'ai' };
  }
  if (state.player.health <= 0) return { gameOver: true, winner: 'ai' };
  if (state.ai.health <= 0) return { gameOver: true, winner: 'player' };
  if (state.player.score >= WIN_SCORE) return { gameOver: true, winner: 'player' };
  if (state.ai.score >= WIN_SCORE) return { gameOver: true, winner: 'ai' };
  return { gameOver: false, winner: null };
}

/**
 * 計算準確率
 */
export function calculateAccuracy(hits: number, throws: number): number {
  return throws > 0 ? (hits / throws) * 100 : 0;
}

/**
 * 驗證分數合理性
 */
export function validateScore(result: {
  score: number;
  playerScore: number;
  aiScore: number;
  playerHits: number;
  aiHits: number;
  snowballsThrown: number;
  snowballsHit: number;
  accuracy: number;
}): { ok: boolean; reason?: string } {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }

  if (result.playerScore < 0 || result.aiScore < 0) {
    return { ok: false, reason: 'Scores must be non-negative' };
  }

  if (result.playerHits < 0 || result.aiHits < 0) {
    return { ok: false, reason: 'Hits must be non-negative' };
  }

  if (result.snowballsThrown < 0 || result.snowballsHit < 0) {
    return { ok: false, reason: 'Snowball counts must be non-negative' };
  }

  if (result.snowballsHit > result.snowballsThrown) {
    return { ok: false, reason: 'Hits cannot exceed throws' };
  }

  if (result.accuracy < 0 || result.accuracy > 100) {
    return { ok: false, reason: 'Invalid accuracy' };
  }

  const expectedAccuracy = calculateAccuracy(result.snowballsHit, result.snowballsThrown);
  if (Math.abs(result.accuracy - expectedAccuracy) > 1) {
    return { ok: false, reason: 'Accuracy does not match hits/throws' };
  }

  // 合理上限：分數 = 擊中數*100 + 勝利獎勵500 + 血量獎勵(滿血3*50=150)
  const maxPossibleScore = result.playerScore * 100 + 500 + 150;
  if (result.score > maxPossibleScore) {
    return { ok: false, reason: 'Score exceeds plausible maximum' };
  }

  return { ok: true };
}