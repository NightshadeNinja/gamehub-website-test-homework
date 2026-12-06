/**
 * 極速賽車 - 純邏輯層 (無副作用、可單元測試)
 * 所有函式皆為 pure function，方便測試與 SSR 一致性
 */

export interface Pos {
  x: number;
  y: number;
}

export type LaneIndex = 0 | 1 | 2;

/** 遊戲設定常數 */
export const CONFIG = {
  // 邏輯畫布尺寸
  LOGICAL_W: 360,
  LOGICAL_H: 640,

  // 玩家車輛
  PLAYER_W: 44,
  PLAYER_H: 72,
  PLAYER_START_X: 180,
  PLAYER_START_Y: 520,
  PLAYER_SPEED_X: 6.5, // px per frame (at 60fps)

  // 賽道
  ROAD_LEFT: 40,
  ROAD_RIGHT: 320,
  LANE_COUNT: 3,
  LANE_WIDTH: (320 - 40) / 3,
  LINE_H: 40,
  LINE_GAP: 30,
  LINE_SPEED_MULT: 1.2,

  // 障礙車
  OBSTACLE_W: 40,
  OBSTACLE_H: 68,
  OBSTACLE_SPAWN_BASE: 1800, // ms
  OBSTACLE_SPAWN_MIN: 600,
  OBSTACLE_COLORS: ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#d946ef', '#ff9f1c'],

  // 遊戲節奏
  BASE_SPEED: 3.5,
  MAX_SPEED: 14,
  SPEED_UP_INTERVAL: 8000, // ms
  SPEED_UP_AMOUNT: 0.6,
  DODGE_BONUS: 50,
  DISTANCE_SCORE_MULT: 0.1,
} as const;

/** 車道中心 X 座標 */
export const LANE_CENTERS: number[] = [
  CONFIG.ROAD_LEFT + CONFIG.LANE_WIDTH * 0.5,
  CONFIG.ROAD_LEFT + CONFIG.LANE_WIDTH * 1.5,
  CONFIG.ROAD_LEFT + CONFIG.LANE_WIDTH * 2.5,
];

/** 玩家狀態 */
export interface PlayerState {
  x: number;          // 當前 X (平滑插值中)
  y: number;          // 固定 Y
  lane: LaneIndex;    // 目標車道 0/1/2
  targetX: number;    // 目標 X (車道中心)
  color: string;
}

/** 障礙車狀態 */
export interface ObstacleState {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  lane: LaneIndex;
  passed: boolean;    // 是否已超過玩家 (用於加分)
}

/** 遊戲完整狀態 */
export interface RacingState {
  player: PlayerState;
  obstacles: ObstacleState[];
  roadLineOffset: number;
  score: number;
  distance: number;
  speed: number;
  speedMultiplier: number;
  lastSpeedUpTime: number;  // 遊戲時間 (ms)
  lastSpawnTime: number;    // 遊戲時間 (ms)
  spawnInterval: number;    // 當前生成間隔 (ms)
  over: boolean;
}

/** 遊戲結束資訊 */
export interface RacingEndInfo {
  score: number;
  distance: number;
  maxSpeed: number;
  durationSec: number;
}

/** 初始玩家狀態 */
export function initPlayer(_rng: () => number = Math.random): PlayerState {
  return {
    x: CONFIG.PLAYER_START_X,
    y: CONFIG.PLAYER_START_Y,
    lane: 1,
    targetX: LANE_CENTERS[1],
    color: '#58a6ff',
  };
}

/** 初始遊戲狀態 (deterministic for SSR) */
export function initRacingState(rng: () => number = Math.random): RacingState {
  return {
    player: initPlayer(rng),
    obstacles: [],
    roadLineOffset: 0,
    score: 0,
    distance: 0,
    speed: CONFIG.BASE_SPEED,
    speedMultiplier: 1.0,
    lastSpeedUpTime: 0,
    lastSpawnTime: 0,
    spawnInterval: CONFIG.OBSTACLE_SPAWN_BASE,
    over: false,
  };
}

/** SSR 用的 deterministic 初始狀態 */
export const initialRacingState: RacingState = initRacingState(() => 0);

/** 檢查 AABB 碰撞 */
export function checkCollision(
  player: PlayerState,
  obstacle: ObstacleState
): boolean {
  const pLeft = player.x - CONFIG.PLAYER_W / 2;
  const pRight = player.x + CONFIG.PLAYER_W / 2;
  const pTop = player.y - CONFIG.PLAYER_H / 2;
  const pBottom = player.y + CONFIG.PLAYER_H / 2;

  const oLeft = obstacle.x - obstacle.w / 2;
  const oRight = obstacle.x + obstacle.w / 2;
  const oTop = obstacle.y - obstacle.h / 2;
  const oBottom = obstacle.y + obstacle.h / 2;

  return pLeft < oRight && pRight > oLeft && pTop < oBottom && pBottom > oTop;
}

/** 隨機選擇車道 (避免連續同車道) */
export function pickRandomLane(
  obstacles: ObstacleState[],
  rng: () => number = Math.random
): LaneIndex {
  let lane = Math.floor(rng() * CONFIG.LANE_COUNT) as LaneIndex;
  if (obstacles.length >= 2) {
    const lastTwo = obstacles.slice(-2);
    if (lastTwo[0].lane === lastTwo[1].lane && lastTwo[0].lane === lane) {
      lane = ((lane + 1) % CONFIG.LANE_COUNT) as LaneIndex;
    }
  }
  return lane;
}

/** 生成障礙車 */
export function spawnObstacle(
  state: RacingState,
  rng: () => number = Math.random
): ObstacleState {
  const lane = pickRandomLane(state.obstacles, rng);
  const color = CONFIG.OBSTACLE_COLORS[Math.floor(rng() * CONFIG.OBSTACLE_COLORS.length)];
  return {
    x: LANE_CENTERS[lane],
    y: -CONFIG.OBSTACLE_H,
    w: CONFIG.OBSTACLE_W,
    h: CONFIG.OBSTACLE_H,
    color,
    lane,
    passed: false,
  };
}

/** 更新玩家水平位置 (平滑插值) */
export function updatePlayerPosition(
  player: PlayerState,
  dt: number // seconds
): PlayerState {
  const dx = player.targetX - player.x;
  const maxStep = CONFIG.PLAYER_SPEED_X * 60 * dt; // 60fps 基準
  if (Math.abs(dx) > 0.5) {
    return {
      ...player,
      x: player.x + Math.sign(dx) * Math.min(maxStep, Math.abs(dx)),
    };
  }
  return { ...player, x: player.targetX };
}

/** 換道指令 */
export function changeLane(state: RacingState, dir: -1 | 1): RacingState {
  const newLane = Math.max(0, Math.min(CONFIG.LANE_COUNT - 1, state.player.lane + dir)) as LaneIndex;
  if (newLane === state.player.lane) return state;
  return {
    ...state,
    player: {
      ...state.player,
      lane: newLane,
      targetX: LANE_CENTERS[newLane],
    },
  };
}

/** 推進一幀 (fixed timestep 邏輯) */
export function step(
  state: RacingState,
  dt: number,           // 秒
  gameTimeMs: number,   // 累積遊戲時間 (ms)
  rng: () => number = Math.random
): RacingState {
  if (state.over) return state;

  const frameSpeed = state.speed * 60 * dt; // 距離增量 (px)

  // 1. 更新玩家位置
  const player = updatePlayerPosition(state.player, dt);

  // 2. 更新路面線條偏移
  const lineCycle = CONFIG.LINE_H + CONFIG.LINE_GAP;
  let roadLineOffset = state.roadLineOffset + frameSpeed * CONFIG.LINE_SPEED_MULT;
  if (roadLineOffset >= lineCycle) roadLineOffset -= lineCycle;

  // 3. 更新距離；分數採「累積制」：原分數 + 距離分差 (+ 閃避加分，見步驟 6)
  //    這樣閃避拿到的獎勵分不會在後續幀被距離重算洗掉
  const distance = state.distance + frameSpeed;
  const distanceScoreDelta =
    Math.floor(distance * CONFIG.DISTANCE_SCORE_MULT) -
    Math.floor(state.distance * CONFIG.DISTANCE_SCORE_MULT);
  let finalScore = state.score + distanceScoreDelta;

  // 4. 檢查加速
  let speed = state.speed;
  let speedMultiplier = state.speedMultiplier;
  let lastSpeedUpTime = state.lastSpeedUpTime;
  let spawnInterval = state.spawnInterval;

  if (gameTimeMs - lastSpeedUpTime >= CONFIG.SPEED_UP_INTERVAL) {
    speed = Math.min(CONFIG.MAX_SPEED, speed + CONFIG.SPEED_UP_AMOUNT);
    speedMultiplier = speed / CONFIG.BASE_SPEED;
    lastSpeedUpTime = gameTimeMs;
    spawnInterval = Math.max(
      CONFIG.OBSTACLE_SPAWN_MIN,
      CONFIG.OBSTACLE_SPAWN_BASE / speedMultiplier
    );
  }

  // 5. 生成障礙車
  const obstacles = [...state.obstacles];
  let lastSpawnTime = state.lastSpawnTime;
  if (gameTimeMs - lastSpawnTime >= spawnInterval) {
    obstacles.push(spawnObstacle(state, rng));
    lastSpawnTime = gameTimeMs;
  }

  // 6. 更新障礙車、碰撞檢測、閃避加分
  let over = false;

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    const newY = obs.y + frameSpeed;

    // 碰撞檢測
    if (checkCollision(player, { ...obs, y: newY })) {
      over = true;
      break;
    }

    // 閃避加分：障礙車底部越過玩家底部時 +50
    let passed = obs.passed;
    if (!passed && newY > player.y + CONFIG.PLAYER_H / 2) {
      passed = true;
      finalScore += CONFIG.DODGE_BONUS;
    }

    // 移除超出畫面的障礙車 (放在加分之後，確保即將離場的車也能拿到閃避分)
    if (newY > CONFIG.LOGICAL_H + CONFIG.OBSTACLE_H) {
      obstacles.splice(i, 1);
      continue;
    }

    obstacles[i] = { ...obs, y: newY, passed };
  }

  return {
    ...state,
    player,
    obstacles,
    roadLineOffset,
    score: finalScore,
    distance,
    speed,
    speedMultiplier,
    lastSpeedUpTime,
    lastSpawnTime,
    spawnInterval,
    over,
  };
}

/** 計算遊戲時長 (秒) */
export function calculateDurationSec(startedAt: number, elapsedMs: number, now: number): number {
  const totalMs = elapsedMs + Math.max(0, now - startedAt);
  return Math.max(0, Math.round(totalMs / 1000));
}

/** 驗證分數合法性 (用於 Server-side validation) */
export function validateScore(result: {
  score: number;
  metadata?: Record<string, unknown>;
}): { ok: boolean; reason?: string } {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }

  // 距離分 + 閃避加分，理論最大值約: 640/0.1 * 0.1 + 很多閃避
  // 給一個寬鬆上限
  if (result.score > 500000) {
    return { ok: false, reason: 'Score exceeds plausible maximum' };
  }

  const distance = result.metadata?.distance;
  if (typeof distance === 'number') {
    if (distance < 0 || distance > 1000000) {
      return { ok: false, reason: 'Impossible distance' };
    }
    // 距離分約等於 distance * 0.1
    const expectedMin = Math.floor(distance * CONFIG.DISTANCE_SCORE_MULT);
    if (result.score < expectedMin) {
      return { ok: false, reason: 'Score lower than distance-only minimum' };
    }
  }

  const maxSpeed = result.metadata?.maxSpeed;
  if (typeof maxSpeed === 'number') {
    if (maxSpeed < CONFIG.BASE_SPEED || maxSpeed > CONFIG.MAX_SPEED + 1) {
      return { ok: false, reason: 'Impossible max speed' };
    }
  }

  return { ok: true };
}