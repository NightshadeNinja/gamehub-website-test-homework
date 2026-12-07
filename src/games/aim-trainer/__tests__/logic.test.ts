import { describe, it, expect } from 'vitest';
import {
  DIFFICULTY_CONFIG,
  COMBO_BONUS,
  TARGET_COLORS,
  LOGICAL_W,
  LOGICAL_H,
  GAME_DURATION,
  COUNTDOWN_DURATION,
  DIFFICULTY_NAMES,
  spawnTarget,
  updateTarget,
  checkHit,
  calculateHitScore,
  calculateAccuracy,
  calculateAvgReaction,
  validateScore,
} from '../logic';

describe('Aim Trainer Logic', () => {
  describe('Constants', () => {
    it('should have correct game duration', () => {
      expect(GAME_DURATION).toBe(30);
    });

    it('should have correct countdown duration', () => {
      expect(COUNTDOWN_DURATION).toBe(3);
    });

    it('should have correct canvas dimensions', () => {
      expect(LOGICAL_W).toBe(600);
      expect(LOGICAL_H).toBe(450);
    });

    it('should have difficulty configs for all three levels', () => {
      expect(DIFFICULTY_CONFIG.easy).toBeDefined();
      expect(DIFFICULTY_CONFIG.normal).toBeDefined();
      expect(DIFFICULTY_CONFIG.hard).toBeDefined();
    });

    it('should have increasing difficulty from easy to hard', () => {
      const easy = DIFFICULTY_CONFIG.easy;
      const normal = DIFFICULTY_CONFIG.normal;
      const hard = DIFFICULTY_CONFIG.hard;

      // Hard should have smaller targets
      expect(hard.maxRadius).toBeLessThan(normal.maxRadius);
      expect(normal.maxRadius).toBeLessThan(easy.maxRadius);

      // Hard should have faster shrink rate
      expect(hard.shrinkRate).toBeGreaterThan(normal.shrinkRate);
      expect(normal.shrinkRate).toBeGreaterThan(easy.shrinkRate);

      // Hard should have shorter lifetime
      expect(hard.maxLifetime).toBeLessThan(normal.maxLifetime);
      expect(normal.maxLifetime).toBeLessThan(easy.maxLifetime);

      // Hard should have higher score multiplier
      expect(hard.scoreMultiplier).toBeGreaterThan(normal.scoreMultiplier);
      expect(normal.scoreMultiplier).toBeGreaterThan(easy.scoreMultiplier);

      // Hard should have higher miss penalty
      expect(hard.missPenalty).toBeGreaterThan(normal.missPenalty);
      expect(normal.missPenalty).toBeGreaterThan(easy.missPenalty);
    });

    it('should have combo bonus array', () => {
      expect(COMBO_BONUS).toHaveLength(11);
      expect(COMBO_BONUS[0]).toBe(0);
      expect(COMBO_BONUS[2]).toBe(10);
      expect(COMBO_BONUS[10]).toBe(1000);
    });

    it('should have target colors', () => {
      expect(TARGET_COLORS).toHaveLength(6);
      expect(TARGET_COLORS[0]).toBe('#22d3ee');
    });

    it('should have difficulty names', () => {
      expect(DIFFICULTY_NAMES.easy).toBe('簡單');
      expect(DIFFICULTY_NAMES.normal).toBe('普通');
      expect(DIFFICULTY_NAMES.hard).toBe('困難');
    });
  });

  describe('spawnTarget', () => {
    it('should spawn target within bounds', () => {
      const target = spawnTarget('normal');
      const cfg = DIFFICULTY_CONFIG.normal;
      const margin = cfg.maxRadius + 20;

      expect(target.x).toBeGreaterThanOrEqual(margin);
      expect(target.x).toBeLessThanOrEqual(LOGICAL_W - margin);
      expect(target.y).toBeGreaterThanOrEqual(margin);
      expect(target.y).toBeLessThanOrEqual(LOGICAL_H - margin);
    });

    it('should spawn target with correct radius range', () => {
      const target = spawnTarget('normal');
      const cfg = DIFFICULTY_CONFIG.normal;

      expect(target.radius).toBeGreaterThanOrEqual(cfg.minRadius);
      expect(target.radius).toBeLessThanOrEqual(cfg.maxRadius);
      expect(target.maxRadius).toBe(target.radius);
    });

    it('should spawn target with valid color', () => {
      const target = spawnTarget('normal');
      expect(TARGET_COLORS).toContain(target.color);
    });

    it('should spawn target with lifetime in range', () => {
      const target = spawnTarget('normal');
      const cfg = DIFFICULTY_CONFIG.normal;

      expect(target.lifetime).toBeGreaterThanOrEqual(cfg.minLifetime);
      expect(target.lifetime).toBeLessThanOrEqual(cfg.maxLifetime);
    });

    it('should spawn target with shrinking = true and clicked = false', () => {
      const target = spawnTarget('normal');
      expect(target.shrinking).toBe(true);
      expect(target.clicked).toBe(false);
    });

    it('should spawn target with spawnTime set', () => {
      const before = performance.now();
      const target = spawnTarget('normal');
      const after = performance.now();

      expect(target.spawnTime).toBeGreaterThanOrEqual(before);
      expect(target.spawnTime).toBeLessThanOrEqual(after);
    });

    it('should respect different difficulty configs', () => {
      const easyTarget = spawnTarget('easy');
      const hardTarget = spawnTarget('hard');

      // Easy targets should generally be larger
      expect(easyTarget.maxRadius).toBeGreaterThanOrEqual(hardTarget.maxRadius);
    });
  });

  describe('updateTarget', () => {
    it('should return expired=true when target lifetime exceeded', () => {
      const target = spawnTarget('normal');
      // Manually set spawnTime to past
      target.spawnTime = performance.now() - (target.lifetime + 0.1) * 1000;

      const { expired } = updateTarget(target, 0.016, 'normal');
      expect(expired).toBe(true);
    });

    it('should return expired=false when target lifetime not exceeded', () => {
      const target = spawnTarget('normal');
      target.spawnTime = performance.now();

      const { expired } = updateTarget(target, 0.016, 'normal');
      expect(expired).toBe(false);
    });

    it('should shrink target radius over time', () => {
      const target = spawnTarget('normal');
      target.spawnTime = performance.now();
      const initialRadius = target.radius;

      // Simulate 1 second
      const { target: updatedTarget } = updateTarget(target, 1, 'normal');
      const cfg = DIFFICULTY_CONFIG.normal;

      expect(updatedTarget).not.toBeNull();
      expect(updatedTarget!.radius).toBeLessThan(initialRadius);
      expect(updatedTarget!.radius).toBe(initialRadius - cfg.shrinkRate * 1);
    });

    it('should stop shrinking at minimum threshold', () => {
      const target = spawnTarget('normal');
      target.spawnTime = performance.now();
      target.radius = DIFFICULTY_CONFIG.normal.minRadius * 0.3;
      target.shrinking = true;

      // After 1 second, radius shrinks by shrinkRate (1.5), then stops at threshold
      const { target: updatedTarget } = updateTarget(target, 1, 'normal');

      expect(updatedTarget).not.toBeNull();
      expect(updatedTarget!.shrinking).toBe(false);
      // Radius shrinks by 1.5 first, then stops
      expect(updatedTarget!.radius).toBe(DIFFICULTY_CONFIG.normal.minRadius * 0.3 - DIFFICULTY_CONFIG.normal.shrinkRate);
    });

    it('should handle null target', () => {
      const { target, expired } = updateTarget(null, 0.016, 'normal');
      expect(target).toBeNull();
      expect(expired).toBe(false);
    });

    it('should handle already clicked target', () => {
      const target = spawnTarget('normal');
      target.clicked = true;

      const { target: updatedTarget, expired } = updateTarget(target, 0.016, 'normal');
      expect(updatedTarget).toBe(target);
      expect(expired).toBe(false);
    });
  });

  describe('checkHit', () => {
    it('should return true for click inside target', () => {
      const target = spawnTarget('normal');
      target.x = 300;
      target.y = 225;
      target.radius = 50;

      expect(checkHit(target, 300, 225)).toBe(true); // center
      expect(checkHit(target, 340, 225)).toBe(true); // edge
      expect(checkHit(target, 260, 225)).toBe(true); // edge
    });

    it('should return false for click outside target', () => {
      const target = spawnTarget('normal');
      target.x = 300;
      target.y = 225;
      target.radius = 50;

      expect(checkHit(target, 360, 225)).toBe(false);
      expect(checkHit(target, 240, 225)).toBe(false);
    });

    it('should return false for null target', () => {
      expect(checkHit(null, 300, 225)).toBe(false);
    });

    it('should return false for clicked target', () => {
      const target = spawnTarget('normal');
      target.clicked = true;

      expect(checkHit(target, 300, 225)).toBe(false);
    });
  });

  describe('calculateHitScore', () => {
    it('should calculate score with all components', () => {
      const target = spawnTarget('normal');
      target.maxRadius = 40;
      target.radius = 30;

      const score = calculateHitScore(target, 200, 3, 'normal');
      const cfg = DIFFICULTY_CONFIG.normal;

      const baseScore = Math.floor(100 * cfg.scoreMultiplier); // 150
      const comboBonus = COMBO_BONUS[3]; // 25
      const sizeBonus = Math.floor((target.maxRadius / cfg.maxRadius) * 50); // ~50
      const speedBonus = Math.max(0, Math.floor((1 - 200 / 1000) * 100)); // 80

      expect(score).toBe(baseScore + comboBonus + sizeBonus + speedBonus);
    });

    it('should cap combo bonus at array length', () => {
      const target = spawnTarget('normal');
      target.maxRadius = 40;

      const score1 = calculateHitScore(target, 200, 15, 'normal');
      const score2 = calculateHitScore(target, 200, 10, 'normal');

      // Both should use COMBO_BONUS[10] = 1000
      expect(score1).toBe(score2);
    });

    it('should give higher score for faster reaction', () => {
      const target = spawnTarget('normal');
      target.maxRadius = 40;

      const fastScore = calculateHitScore(target, 100, 1, 'normal');
      const slowScore = calculateHitScore(target, 800, 1, 'normal');

      expect(fastScore).toBeGreaterThan(slowScore);
    });

    it('should give higher score for larger target', () => {
      const target1 = { ...spawnTarget('normal'), maxRadius: 45, radius: 30 };
      const target2 = { ...spawnTarget('normal'), maxRadius: 25, radius: 20 };

      const score1 = calculateHitScore(target1, 200, 1, 'normal');
      const score2 = calculateHitScore(target2, 200, 1, 'normal');

      expect(score1).toBeGreaterThan(score2);
    });

    it('should apply difficulty multiplier', () => {
      const target = spawnTarget('normal');
      target.maxRadius = 40;
      target.radius = 30;

      const easyScore = calculateHitScore(target, 200, 1, 'easy');
      const normalScore = calculateHitScore(target, 200, 1, 'normal');
      const hardScore = calculateHitScore(target, 200, 1, 'hard');

      expect(hardScore).toBeGreaterThan(normalScore);
      expect(normalScore).toBeGreaterThan(easyScore);
    });
  });

  describe('calculateAccuracy', () => {
    it('should return 0 when no attempts', () => {
      expect(calculateAccuracy(0, 0)).toBe(0);
    });

    it('should return 100 when all hits', () => {
      expect(calculateAccuracy(10, 0)).toBe(100);
    });

    it('should return 0 when all misses', () => {
      expect(calculateAccuracy(0, 10)).toBe(0);
    });

    it('should calculate correct percentage', () => {
      expect(calculateAccuracy(5, 5)).toBe(50);
      expect(calculateAccuracy(3, 7)).toBe(30);
      expect(calculateAccuracy(7, 3)).toBe(70);
    });
  });

  describe('calculateAvgReaction', () => {
    it('should return 0 for empty array', () => {
      expect(calculateAvgReaction([])).toBe(0);
    });

    it('should calculate average correctly', () => {
      expect(calculateAvgReaction([100, 200, 300])).toBe(200);
      expect(calculateAvgReaction([150, 250])).toBe(200);
    });
  });

  describe('validateScore', () => {
    it('should accept valid score', () => {
      const result = validateScore({
        score: 10000,
        hits: 50,
        misses: 5,
        accuracy: 90.9,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(true);
    });

    it('should reject negative score', () => {
      const result = validateScore({
        score: -100,
        hits: 50,
        misses: 5,
        accuracy: 90.9,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('non-negative');
    });

    it('should reject non-integer score', () => {
      const result = validateScore({
        score: 100.5,
        hits: 50,
        misses: 5,
        accuracy: 90.9,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('integer');
    });

    it('should reject negative hits', () => {
      const result = validateScore({
        score: 10000,
        hits: -1,
        misses: 5,
        accuracy: 90.9,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('non-negative');
    });

    it('should reject negative misses', () => {
      const result = validateScore({
        score: 10000,
        hits: 50,
        misses: -1,
        accuracy: 90.9,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('non-negative');
    });

    it('should reject invalid accuracy (out of range)', () => {
      const result = validateScore({
        score: 10000,
        hits: 50,
        misses: 5,
        accuracy: 150, // Out of 0-100 range
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('Invalid accuracy');
    });

    it('should reject accuracy mismatch with hits/misses', () => {
      const result = validateScore({
        score: 10000,
        hits: 50,
        misses: 5,
        accuracy: 50, // Should be ~90.9
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('Accuracy does not match');
    });

    it('should reject impossible reaction time', () => {
      const result = validateScore({
        score: 10000,
        hits: 50,
        misses: 5,
        accuracy: 90.9,
        avgReaction: 10,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('reaction');
    });

    it('should reject maxCombo > hits', () => {
      const result = validateScore({
        score: 10000,
        hits: 10,
        misses: 5,
        accuracy: 66.6,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('combo');
    });

    it('should reject accuracy mismatch', () => {
      const result = validateScore({
        score: 10000,
        hits: 50,
        misses: 5,
        accuracy: 50, // Should be ~90.9
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('Accuracy does not match');
    });

    it('should reject score exceeding plausible maximum', () => {
      const result = validateScore({
        score: 200000,
        hits: 50,
        misses: 5,
        accuracy: 90.9,
        avgReaction: 300,
        maxCombo: 15,
      });
      expect(result.ok).toBe(false);
      expect(result.reason).toContain('plausible maximum');
    });
  });
});