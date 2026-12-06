import { describe, it, expect } from 'vitest';
import {
  CONFIG,
  LANE_CENTERS,
  initRacingState,
  initialRacingState,
  initPlayer,
  checkCollision,
  pickRandomLane,
  spawnObstacle,
  updatePlayerPosition,
  changeLane,
  step,
  calculateDurationSec,
  validateScore,
} from '../logic';

describe('Racing Game Logic', () => {
  // Deterministic RNG for testing
  const makeRng = (sequence: number[]) => {
    let i = 0;
    return () => sequence[i++ % sequence.length];
  };

  describe('Constants', () => {
    it('should have correct lane centers', () => {
      expect(LANE_CENTERS).toHaveLength(3);
      expect(LANE_CENTERS[0]).toBeCloseTo(CONFIG.ROAD_LEFT + CONFIG.LANE_WIDTH * 0.5);
      expect(LANE_CENTERS[1]).toBeCloseTo(CONFIG.ROAD_LEFT + CONFIG.LANE_WIDTH * 1.5);
      expect(LANE_CENTERS[2]).toBeCloseTo(CONFIG.ROAD_LEFT + CONFIG.LANE_WIDTH * 2.5);
    });

    it('should have LANE_WIDTH matching road width / 3', () => {
      expect(CONFIG.LANE_WIDTH).toBeCloseTo((CONFIG.ROAD_RIGHT - CONFIG.ROAD_LEFT) / 3);
    });
  });

  describe('initPlayer', () => {
    it('should return correct initial player state', () => {
      const player = initPlayer(() => 0);
      expect(player.x).toBe(CONFIG.PLAYER_START_X);
      expect(player.y).toBe(CONFIG.PLAYER_START_Y);
      expect(player.lane).toBe(1);
      expect(player.targetX).toBe(LANE_CENTERS[1]);
      expect(player.color).toBe('#58a6ff');
    });
  });

  describe('initRacingState', () => {
    it('should return correct initial game state', () => {
      const state = initRacingState(() => 0);
      expect(state.player.x).toBe(CONFIG.PLAYER_START_X);
      expect(state.player.lane).toBe(1);
      expect(state.obstacles).toHaveLength(0);
      expect(state.roadLineOffset).toBe(0);
      expect(state.score).toBe(0);
      expect(state.distance).toBe(0);
      expect(state.speed).toBe(CONFIG.BASE_SPEED);
      expect(state.speedMultiplier).toBe(1.0);
      expect(state.lastSpeedUpTime).toBe(0);
      expect(state.lastSpawnTime).toBe(0);
      expect(state.spawnInterval).toBe(CONFIG.OBSTACLE_SPAWN_BASE);
      expect(state.over).toBe(false);
    });

    it('should be deterministic with seed rng', () => {
      const s1 = initRacingState(() => 0.5);
      const s2 = initRacingState(() => 0.5);
      expect(s1).toEqual(s2);
    });
  });

  describe('checkCollision', () => {
    it('should detect collision when overlapping', () => {
      const player = { x: 180, y: 520, lane: 1 as const, targetX: 180, color: '#58a6ff' };
      const obstacle = { x: 180, y: 520, w: 40, h: 68, color: '#ff6b6b', lane: 1 as const, passed: false };
      expect(checkCollision(player, obstacle)).toBe(true);
    });

    it('should not detect collision when separated horizontally', () => {
      const player = { x: 100, y: 520, lane: 0 as const, targetX: 100, color: '#58a6ff' };
      const obstacle = { x: 260, y: 520, w: 40, h: 68, color: '#ff6b6b', lane: 2 as const, passed: false };
      expect(checkCollision(player, obstacle)).toBe(false);
    });

    it('should not detect collision when separated vertically', () => {
      const player = { x: 180, y: 520, lane: 1 as const, targetX: 180, color: '#58a6ff' };
      const obstacle = { x: 180, y: 300, w: 40, h: 68, color: '#ff6b6b', lane: 1 as const, passed: false };
      expect(checkCollision(player, obstacle)).toBe(false);
    });

    it('should detect collision at edges', () => {
      const player = { x: 180, y: 520, lane: 1 as const, targetX: 180, color: '#58a6ff' };
      // Obstacle right at player's left edge
      const obstacle = {
        x: 180 - CONFIG.PLAYER_W / 2 - CONFIG.OBSTACLE_W / 2 + 0.1,
        y: 520,
        w: CONFIG.OBSTACLE_W,
        h: CONFIG.OBSTACLE_H,
        color: '#ff6b6b',
        lane: 1 as const,
        passed: false,
      };
      expect(checkCollision(player, obstacle)).toBe(true);
    });
  });

  describe('pickRandomLane', () => {
    it('should return valid lane index', () => {
      const rng = makeRng([0.1, 0.5, 0.9]);
      for (let i = 0; i < 10; i++) {
        const lane = pickRandomLane([], rng);
        expect(lane).toBeGreaterThanOrEqual(0);
        expect(lane).toBeLessThan(3);
      }
    });

    it('should avoid three consecutive same lanes', () => {
      const obstacles = [
        { x: 0, y: 0, w: 40, h: 68, color: '#f00', lane: 1 as const, passed: false },
        { x: 0, y: -100, w: 40, h: 68, color: '#f00', lane: 1 as const, passed: false },
      ];
      // RNG that would pick lane 1
      const rng = makeRng([0.5]); // 0.5 * 3 = 1.5 -> floor = 1
      const lane = pickRandomLane(obstacles, rng);
      expect(lane).not.toBe(1); // Should avoid lane 1
    });
  });

  describe('spawnObstacle', () => {
    it('should create obstacle at top of screen', () => {
      const state = initRacingState(() => 0);
      const obs = spawnObstacle(state, () => 0.2); // lane 0
      expect(obs.x).toBe(LANE_CENTERS[0]);
      expect(obs.y).toBe(-CONFIG.OBSTACLE_H);
      expect(obs.w).toBe(CONFIG.OBSTACLE_W);
      expect(obs.h).toBe(CONFIG.OBSTACLE_H);
      expect(obs.passed).toBe(false);
      expect(CONFIG.OBSTACLE_COLORS).toContain(obs.color);
    });
  });

  describe('updatePlayerPosition', () => {
    it('should move player toward targetX', () => {
      const player = { ...initPlayer(() => 0), targetX: 260 }; // Move right
      const updated = updatePlayerPosition(player, 1/60); // 1 frame at 60fps
      expect(updated.x).toBeGreaterThan(player.x);
      expect(updated.x).toBeLessThanOrEqual(player.targetX);
    });

    it('should snap to targetX when close', () => {
      const player = { ...initPlayer(() => 0), x: 179.9, targetX: 180 };
      const updated = updatePlayerPosition(player, 1/60);
      expect(updated.x).toBe(180);
    });

    it('should not overshoot targetX', () => {
      const player = { ...initPlayer(() => 0), x: 100, targetX: 180 };
      const updated = updatePlayerPosition(player, 10); // Large dt
      expect(updated.x).toBeLessThanOrEqual(180);
    });
  });

  describe('changeLane', () => {
    it('should change lane left', () => {
      const state = initRacingState(() => 0);
      const newState = changeLane(state, -1);
      expect(newState.player.lane).toBe(0);
      expect(newState.player.targetX).toBe(LANE_CENTERS[0]);
    });

    it('should change lane right', () => {
      const state = initRacingState(() => 0);
      const newState = changeLane(state, 1);
      expect(newState.player.lane).toBe(2);
      expect(newState.player.targetX).toBe(LANE_CENTERS[2]);
    });

    it('should not go beyond left boundary', () => {
      const state = { ...initRacingState(() => 0), player: { ...initPlayer(() => 0), lane: 0 as const, targetX: LANE_CENTERS[0] } };
      const newState = changeLane(state, -1);
      expect(newState.player.lane).toBe(0);
    });

    it('should not go beyond right boundary', () => {
      const state = { ...initRacingState(() => 0), player: { ...initPlayer(() => 0), lane: 2 as const, targetX: LANE_CENTERS[2] } };
      const newState = changeLane(state, 1);
      expect(newState.player.lane).toBe(2);
    });

    it('should return same state if lane unchanged', () => {
      const state = initRacingState(() => 0);
      const newState = changeLane(state, 0 as -1 | 1);
      expect(newState).toBe(state);
    });
  });

  describe('step', () => {
    it('should not modify state when over', () => {
      const state = { ...initRacingState(() => 0), over: true };
      const newState = step(state, 1/60, 1000, () => 0);
      expect(newState).toBe(state);
    });

    it('should increase distance and score over time', () => {
      const state = initRacingState(() => 0);
      const newState = step(state, 1/60, 1000, () => 0); // 1 frame
      expect(newState.distance).toBeGreaterThan(0);
      expect(newState.score).toBeGreaterThanOrEqual(0);
    });

    it('should update roadLineOffset', () => {
      const state = initRacingState(() => 0);
      const newState = step(state, 1/60, 1000, () => 0);
      expect(newState.roadLineOffset).toBeGreaterThan(0);
    });

    it('should move obstacles downward', () => {
      const state = {
        ...initRacingState(() => 0),
        obstacles: [{ x: 180, y: 100, w: 40, h: 68, color: '#f00', lane: 1 as const, passed: false }],
      };
      const newState = step(state, 1/60, 1000, () => 0);
      expect(newState.obstacles[0].y).toBeGreaterThan(100);
    });

    it('should detect collision and set over', () => {
      const state = {
        ...initRacingState(() => 0),
        player: { ...initPlayer(() => 0), x: 180, y: 520 },
        obstacles: [{ x: 180, y: 500, w: 40, h: 68, color: '#f00', lane: 1 as const, passed: false }],
      };
      const newState = step(state, 1/60, 1000, () => 0);
      expect(newState.over).toBe(true);
    });

    it('should add dodge bonus when obstacle passes player', () => {
      const state = {
        ...initRacingState(() => 0),
        player: { ...initPlayer(() => 0), x: 180, y: 520 },
        obstacles: [{ x: 180, y: 500, w: 40, h: 68, color: '#f00', lane: 1 as const, passed: false }],
        distance: 1000,
        score: 100, // 與 distance 一致：floor(1000 * 0.1) = 100
      };
      // dt=0.5 → frameSpeed = 3.5 * 60 * 0.5 = 105
      // 障礙車 newY = 605 > 玩家底部 (520 + 36 = 556) → 閃避成立
      // 但 605 < 離場門檻 (640 + 68 = 708)，障礙車仍在畫面上
      const newState = step(state, 0.5, 1000, () => 0);
      // 距離分增量 = floor(1105 * 0.1) - floor(1000 * 0.1) = 110 - 100 = 10
      expect(newState.score).toBe(100 + 10 + CONFIG.DODGE_BONUS);
      expect(newState.obstacles[0].passed).toBe(true);
    });

    it('should remove obstacles that go off screen', () => {
      const state = {
        ...initRacingState(() => 0),
        obstacles: [{ x: 180, y: CONFIG.LOGICAL_H + CONFIG.OBSTACLE_H + 10, w: 40, h: 68, color: '#f00', lane: 1 as const, passed: false }],
      };
      const newState = step(state, 1/60, 1000, () => 0);
      expect(newState.obstacles).toHaveLength(0);
    });

    it('should increase speed over time', () => {
      const state = {
        ...initRacingState(() => 0),
        speed: CONFIG.BASE_SPEED,
        lastSpeedUpTime: 0,
      };
      // Simulate time passing beyond SPEED_UP_INTERVAL
      const newState = step(state, 1/60, CONFIG.SPEED_UP_INTERVAL + 100, () => 0);
      expect(newState.speed).toBeGreaterThan(CONFIG.BASE_SPEED);
      expect(newState.speedMultiplier).toBeGreaterThan(1.0);
    });

    it('should not exceed MAX_SPEED', () => {
      const state = {
        ...initRacingState(() => 0),
        speed: CONFIG.MAX_SPEED,
        lastSpeedUpTime: 0,
      };
      const newState = step(state, 1/60, CONFIG.SPEED_UP_INTERVAL + 100, () => 0);
      expect(newState.speed).toBe(CONFIG.MAX_SPEED);
    });

    it('should decrease spawn interval as speed increases', () => {
      const state = {
        ...initRacingState(() => 0),
        speed: CONFIG.BASE_SPEED * 2,
        speedMultiplier: 2,
        lastSpeedUpTime: 0,
        spawnInterval: CONFIG.OBSTACLE_SPAWN_BASE,
      };
      const newState = step(state, 1/60, CONFIG.SPEED_UP_INTERVAL + 100, () => 0);
      expect(newState.spawnInterval).toBeLessThan(CONFIG.OBSTACLE_SPAWN_BASE);
      expect(newState.spawnInterval).toBeGreaterThanOrEqual(CONFIG.OBSTACLE_SPAWN_MIN);
    });

    it('should spawn new obstacles based on spawnInterval', () => {
      const state = {
        ...initRacingState(() => 0),
        lastSpawnTime: 0,
        spawnInterval: 100, // Very short for testing
      };
      const newState = step(state, 1/60, 200, () => 0.5);
      expect(newState.obstacles.length).toBeGreaterThan(0);
      expect(newState.lastSpawnTime).toBe(200);
    });
  });

  describe('calculateDurationSec', () => {
    it('should calculate correct duration', () => {
      const startedAt = 1000;
      const elapsedMs = 5000;
      const now = 20000; // 20 seconds after start
      const duration = calculateDurationSec(startedAt, elapsedMs, now);
      expect(duration).toBe(24); // (20000 - 1000 + 5000) / 1000 = 24
    });

    it('should handle paused time correctly', () => {
      const startedAt = 10000;
      const elapsedMs = 5000; // 5 seconds already banked
      const now = 12000; // 2 seconds since resume
      const duration = calculateDurationSec(startedAt, elapsedMs, now);
      expect(duration).toBe(7); // 5 + 2 = 7
    });
  });

  describe('validateScore', () => {
    it('should accept valid score', () => {
      const result = validateScore({ score: 1000, metadata: { distance: 5000 } });
      expect(result.ok).toBe(true);
    });

    it('should reject negative score', () => {
      const result = validateScore({ score: -1 });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('non-negative');
    });

    it('should reject non-integer score', () => {
      const result = validateScore({ score: 100.5 });
      expect(result.ok).toBe(false);
    });

    it('should reject impossibly high score', () => {
      const result = validateScore({ score: 10000000 });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('plausible maximum');
    });

    it('should reject score lower than distance minimum', () => {
      const result = validateScore({ score: 100, metadata: { distance: 5000 } });
      // distance * 0.1 = 500, but score is 100
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('distance-only minimum');
    });

    it('should validate maxSpeed bounds', () => {
      const result1 = validateScore({ score: 1000, metadata: { maxSpeed: 2 } });
      expect(result1.ok).toBe(false);

      const result2 = validateScore({ score: 1000, metadata: { maxSpeed: 20 } });
      expect(result2.ok).toBe(false);

      const result3 = validateScore({ score: 1000, metadata: { maxSpeed: 5 } });
      expect(result3.ok).toBe(true);
    });
  });

  describe('initialRacingState (SSR)', () => {
    it('should be deterministic', () => {
      expect(initialRacingState.player.x).toBe(CONFIG.PLAYER_START_X);
      expect(initialRacingState.player.lane).toBe(1);
      expect(initialRacingState.obstacles).toHaveLength(0);
      expect(initialRacingState.score).toBe(0);
      expect(initialRacingState.speed).toBe(CONFIG.BASE_SPEED);
    });
  });
});