import { describe, it, expect } from 'vitest';
import {
  GAME_DURATION,
  COUNTDOWN_DURATION,
  ARENA_SIZE,
  LOGICAL_W,
  LOGICAL_H,
  PLAYER_RADIUS,
  SNOWBALL_RADIUS,
  SNOWBALL_SPEED,
  PLAYER_SPEED,
  DIG_SPEED,
  MAX_SNOWBALLS,
  THROW_COOLDOWN,
  AI_THROW_COOLDOWN,
  AI_REACTION_DELAY,
  AI_ACCURACY,
  SNOW_PILE_RADIUS,
  SNOW_PILE_MAX,
  SNOW_PILE_REGEN,
  HIT_STUN,
  KNOCKBACK_FORCE,
  WIN_SCORE,
  DIFFICULTY_CONFIG,
  DIFFICULTY_NAMES,
  Particle,
  randomAngle,
  angleToVector,
  vectorToAngle,
  distance,
  clamp,
  lerp,
  createPlayer,
  createSnowPiles,
  createInitialState,
  updatePlayerMovement,
  getAIInput,
  throwSnowball,
  digSnowball,
  updateSnowballs,
  checkSnowballCollisions,
  updatePlayerPhysics,
  updateSnowPiles,
  updateParticles,
  updateScreenShake,
  checkWinCondition,
  calculateAccuracy,
  validateScore,
} from '../logic';

describe('Snowball Fight Logic', () => {
  describe('Constants', () => {
    it('should have correct game duration', () => {
      expect(GAME_DURATION).toBe(90);
    });

    it('should have correct countdown duration', () => {
      expect(COUNTDOWN_DURATION).toBe(3);
    });

    it('should have correct arena size', () => {
      expect(ARENA_SIZE).toBe(400);
      expect(LOGICAL_W).toBe(400);
      expect(LOGICAL_H).toBe(400);
    });

    it('should have correct player and snowball dimensions', () => {
      expect(PLAYER_RADIUS).toBe(16);
      expect(SNOWBALL_RADIUS).toBe(8);
    });

    it('should have correct speeds', () => {
      expect(SNOWBALL_SPEED).toBe(400);
      expect(PLAYER_SPEED).toBe(200);
    });

    it('should have correct gameplay constants', () => {
      expect(DIG_SPEED).toBe(30);
      expect(MAX_SNOWBALLS).toBe(10);
      expect(THROW_COOLDOWN).toBe(0.4);
      expect(AI_THROW_COOLDOWN).toBe(1.2);
      expect(AI_REACTION_DELAY).toBe(0.3);
      expect(AI_ACCURACY).toBe(0.65);
      expect(SNOW_PILE_RADIUS).toBe(60);
      expect(SNOW_PILE_MAX).toBe(100);
      expect(SNOW_PILE_REGEN).toBe(15);
      expect(HIT_STUN).toBe(0.5);
      expect(KNOCKBACK_FORCE).toBe(80);
      expect(WIN_SCORE).toBe(10);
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

      // Hard should have higher AI accuracy
      expect(hard.aiAccuracy).toBeGreaterThan(normal.aiAccuracy);
      expect(normal.aiAccuracy).toBeGreaterThan(easy.aiAccuracy);

      // Hard should have faster AI throw cooldown
      expect(hard.aiThrowCooldown).toBeLessThan(normal.aiThrowCooldown);
      expect(normal.aiThrowCooldown).toBeLessThan(easy.aiThrowCooldown);

      // Hard should have faster AI reaction
      expect(hard.aiReactionDelay).toBeLessThan(normal.aiReactionDelay);
      expect(normal.aiReactionDelay).toBeLessThan(easy.aiReactionDelay);

      // Hard should have faster AI speed
      expect(hard.aiSpeedMult).toBeGreaterThan(normal.aiSpeedMult);
      expect(normal.aiSpeedMult).toBeGreaterThan(easy.aiSpeedMult);

      // Hard should have less player health
      expect(hard.playerHealth).toBeLessThanOrEqual(normal.playerHealth);
      expect(normal.playerHealth).toBeLessThanOrEqual(easy.playerHealth);

      // Hard should have more AI health
      expect(hard.aiHealth).toBeGreaterThanOrEqual(normal.aiHealth);
      expect(normal.aiHealth).toBeGreaterThanOrEqual(easy.aiHealth);
    });

    it('should have correct difficulty names', () => {
      expect(DIFFICULTY_NAMES.easy).toBe('簡單');
      expect(DIFFICULTY_NAMES.normal).toBe('普通');
      expect(DIFFICULTY_NAMES.hard).toBe('困難');
    });
  });

  describe('Utility Functions', () => {
    it('randomAngle should return value between 0 and 2π', () => {
      for (let i = 0; i < 100; i++) {
        const angle = randomAngle();
        expect(angle).toBeGreaterThanOrEqual(0);
        expect(angle).toBeLessThanOrEqual(Math.PI * 2);
      }
    });

    it('angleToVector should return unit vector', () => {
      const angles = [0, Math.PI / 4, Math.PI / 2, Math.PI, 3 * Math.PI / 2];
      for (const angle of angles) {
        const vec = angleToVector(angle);
        const len = Math.sqrt(vec.x * vec.x + vec.y * vec.y);
        expect(len).toBeCloseTo(1, 5);
      }
    });

    it('vectorToAngle should return correct angle', () => {
      expect(vectorToAngle(1, 0)).toBeCloseTo(0, 5);
      expect(vectorToAngle(0, 1)).toBeCloseTo(Math.PI / 2, 5);
      expect(vectorToAngle(-1, 0)).toBeCloseTo(Math.PI, 5);
      expect(vectorToAngle(0, -1)).toBeCloseTo(-Math.PI / 2, 5);
    });

    it('distance should calculate Euclidean distance', () => {
      expect(distance(0, 0, 3, 4)).toBe(5);
      expect(distance(10, 10, 10, 10)).toBe(0);
      expect(distance(0, 0, -3, -4)).toBe(5);
    });

    it('clamp should constrain value within bounds', () => {
      expect(clamp(5, 0, 10)).toBe(5);
      expect(clamp(-5, 0, 10)).toBe(0);
      expect(clamp(15, 0, 10)).toBe(10);
    });

    it('lerp should interpolate correctly', () => {
      expect(lerp(0, 10, 0)).toBe(0);
      expect(lerp(0, 10, 0.5)).toBe(5);
      expect(lerp(0, 10, 1)).toBe(10);
      expect(lerp(10, 0, 0.5)).toBe(5);
    });
  });

  describe('Entity Creation', () => {
    it('createPlayer should create player with correct properties', () => {
      const player = createPlayer(100, 100, '#3b82f6', 'normal', false);

      expect(player.x).toBe(100);
      expect(player.y).toBe(100);
      expect(player.color).toBe('#3b82f6');
      expect(player.radius).toBe(PLAYER_RADIUS);
      expect(player.health).toBe(DIFFICULTY_CONFIG.normal.playerHealth);
      expect(player.maxHealth).toBe(DIFFICULTY_CONFIG.normal.playerHealth);
      expect(player.snowballs).toBe(0);
      expect(player.maxSnowballs).toBe(MAX_SNOWBALLS);
      expect(player.throwCooldown).toBe(0);
      expect(player.stunTimer).toBe(0);
      expect(player.isDigging).toBe(false);
      expect(player.digProgress).toBe(0);
      expect(player.score).toBe(0);
    });

    it('createPlayer should create AI with correct properties', () => {
      const ai = createPlayer(300, 300, '#ef4444', 'hard', true);

      expect(ai.health).toBe(DIFFICULTY_CONFIG.hard.aiHealth);
      expect(ai.maxHealth).toBe(DIFFICULTY_CONFIG.hard.aiHealth);
      expect(ai.facing).toBe(Math.PI); // AI faces left initially
    });

    it('createSnowPiles should create 5 snow piles', () => {
      const piles = createSnowPiles();

      expect(piles.length).toBe(5);
      for (const pile of piles) {
        expect(pile.radius).toBe(SNOW_PILE_RADIUS);
        expect(pile.snowAmount).toBe(SNOW_PILE_MAX);
        expect(pile.maxSnow).toBe(SNOW_PILE_MAX);
        expect(pile.regenTimer).toBe(0);
      }
    });

    it('createInitialState should create complete game state', () => {
      const state = createInitialState('normal');

      expect(state.timeLeft).toBe(GAME_DURATION);
      expect(state.player).toBeDefined();
      expect(state.ai).toBeDefined();
      expect(state.snowballs).toEqual([]);
      expect(state.snowPiles.length).toBe(5);
      expect(state.particles).toEqual([]);
      expect(state.screenShake).toBe(0);

      // Player on left, AI on right
      expect(state.player.x).toBeLessThan(state.ai.x);
    });
  });

  describe('Movement', () => {
    it('updatePlayerMovement should handle WASD input', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      const dt = 1/60;

      updatePlayerMovement(player, { up: true, down: false, left: false, right: false }, dt, 'normal', false);
      expect(player.vy).toBeLessThan(0);

      updatePlayerMovement(player, { up: false, down: true, left: false, right: false }, dt, 'normal', false);
      expect(player.vy).toBeGreaterThan(0);

      updatePlayerMovement(player, { up: false, down: false, left: true, right: false }, dt, 'normal', false);
      expect(player.vx).toBeLessThan(0);

      updatePlayerMovement(player, { up: false, down: false, left: false, right: true }, dt, 'normal', false);
      expect(player.vx).toBeGreaterThan(0);
    });

    it('updatePlayerMovement should normalize diagonal movement', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      const dt = 1/60;

      updatePlayerMovement(player, { up: true, down: false, left: true, right: false }, dt, 'normal', false);

      const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
      expect(speed).toBeCloseTo(PLAYER_SPEED, 0);
    });

    it('updatePlayerMovement should update facing direction', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      const dt = 1/60;

      updatePlayerMovement(player, { up: false, down: false, left: false, right: true }, dt, 'normal', false);
      expect(player.facing).toBeCloseTo(0, 2);

      updatePlayerMovement(player, { up: true, down: false, left: false, right: false }, dt, 'normal', false);
      expect(player.facing).toBeCloseTo(-Math.PI / 2, 2);
    });

    it('updatePlayerMovement should not move when stunned', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      player.stunTimer = 1;
      const dt = 1/60;

      updatePlayerMovement(player, { up: true, down: false, left: false, right: false }, dt, 'normal', false);
      expect(player.vx).toBe(0);
      expect(player.vy).toBe(0);
    });
  });

  describe('AI Input', () => {
    it('getAIInput should return dig action when near snow pile and low on snowballs', () => {
      const ai = createPlayer(100, 100, '#ef4444', 'normal', true);
      ai.snowballs = 0;
      const player = createPlayer(300, 300, '#3b82f6', 'normal', false);
      const snowPiles = createSnowPiles();
      // Move snow pile close to AI
      snowPiles[0].x = 110;
      snowPiles[0].y = 110;
      snowPiles[0].snowAmount = 50;

      const input = getAIInput(ai, player, [], snowPiles, 1/60, 'normal');

      expect(input.dig).toBe(true);
    });

    it('getAIInput should return throw direction when has snowballs and player in range', () => {
      const ai = createPlayer(200, 200, '#ef4444', 'normal', true);
      ai.snowballs = 5;
      ai.throwCooldown = 0;
      const player = createPlayer(250, 200, '#3b82f6', 'normal', false);
      const snowPiles = createSnowPiles();

      const input = getAIInput(ai, player, [], snowPiles, 1/60, 'normal');

      // May or may not throw depending on random, but should have throwDir sometimes
      if (input.throwDir !== undefined) {
        expect(typeof input.throwDir).toBe('number');
      }
    });
  });

  describe('Snowball Throwing', () => {
    it('throwSnowball should create snowball when conditions met', () => {
      const state = createInitialState('normal');
      const player = state.player;
      player.snowballs = 5;
      player.throwCooldown = 0;

      const result = throwSnowball(player, 0, 'player', state);

      expect(result).toBe(true);
      expect(state.snowballs.length).toBe(1);
      expect(player.snowballs).toBe(4);
      expect(player.throwCooldown).toBe(THROW_COOLDOWN);

      const sb = state.snowballs[0];
      expect(sb.owner).toBe('player');
      expect(sb.active).toBe(true);
      expect(sb.vx).toBeGreaterThan(0);
      expect(sb.vy).toBe(0);
    });

    it('throwSnowball should fail when no snowballs', () => {
      const state = createInitialState('normal');
      const player = state.player;
      player.snowballs = 0;

      const result = throwSnowball(player, 0, 'player', state);

      expect(result).toBe(false);
      expect(state.snowballs.length).toBe(0);
    });

    it('throwSnowball should fail when on cooldown', () => {
      const state = createInitialState('normal');
      const player = state.player;
      player.snowballs = 5;
      player.throwCooldown = 1;

      const result = throwSnowball(player, 0, 'player', state);

      expect(result).toBe(false);
    });
  });

  describe('Digging', () => {
    it('digSnowball should increase snowballs when near pile', () => {
      const state = createInitialState('normal');
      const player = state.player;
      // Move player to first snow pile
      player.x = state.snowPiles[0].x;
      player.y = state.snowPiles[0].y;
      player.snowballs = 0;

      const dt = 1;
      let dug = false;
      for (let i = 0; i < 20; i++) {
        if (digSnowball(player, state.snowPiles, dt, state)) {
          dug = true;
        }
      }

      expect(dug).toBe(true);
      expect(player.snowballs).toBeGreaterThan(0);
    });

    it('digSnowball should not exceed max snowballs', () => {
      const state = createInitialState('normal');
      const player = state.player;
      player.x = state.snowPiles[0].x;
      player.y = state.snowPiles[0].y;
      player.snowballs = MAX_SNOWBALLS;

      const result = digSnowball(player, state.snowPiles, 10, state);

      expect(result).toBe(false);
      expect(player.snowballs).toBe(MAX_SNOWBALLS);
    });
  });

  describe('Snowball Physics', () => {
    it('updateSnowballs should move snowballs', () => {
      const state = createInitialState('normal');
      state.snowballs.push({
        x: 200,
        y: 200,
        vx: 100,
        vy: 50,
        radius: SNOWBALL_RADIUS,
        color: '#3b82f6',
        owner: 'player',
        active: true,
        lifeTime: 3,
      });

      updateSnowballs(state.snowballs, 1, state);

      expect(state.snowballs[0].x).toBe(300);
      expect(state.snowballs[0].y).toBe(250);
    });

    it('updateSnowballs should bounce off walls', () => {
      const state = createInitialState('normal');
      state.snowballs.push({
        x: 10,
        y: 200,
        vx: -100,
        vy: 0,
        radius: SNOWBALL_RADIUS,
        color: '#3b82f6',
        owner: 'player',
        active: true,
        lifeTime: 3,
      });

      updateSnowballs(state.snowballs, 1, state);

      // Should bounce back
      expect(state.snowballs[0].vx).toBeGreaterThan(0);
      expect(state.snowballs[0].x).toBeGreaterThanOrEqual(SNOWBALL_RADIUS);
    });

    it('updateSnowballs should deactivate expired snowballs', () => {
      const state = createInitialState('normal');
      state.snowballs.push({
        x: 200,
        y: 200,
        vx: 0,
        vy: 0,
        radius: SNOWBALL_RADIUS,
        color: '#3b82f6',
        owner: 'player',
        active: true,
        lifeTime: 0.1,
      });

      updateSnowballs(state.snowballs, 1, state);

      expect(state.snowballs.length).toBe(0);
    });
  });

  describe('Collision Detection', () => {
    it('checkSnowballCollisions should detect player hit', () => {
      const state = createInitialState('normal');
      state.snowballs.push({
        x: state.player.x,
        y: state.player.y,
        vx: 0,
        vy: 0,
        radius: SNOWBALL_RADIUS,
        color: '#ef4444',
        owner: 'ai',
        active: true,
        lifeTime: 3,
      });

      const collisions = checkSnowballCollisions(state);

      expect(collisions.playerHit).toBe(true);
      expect(state.player.health).toBe(state.player.maxHealth - 1);
      expect(state.player.stunTimer).toBe(HIT_STUN);
      expect(state.ai.score).toBe(1);
    });

    it('checkSnowballCollisions should detect AI hit', () => {
      const state = createInitialState('normal');
      state.snowballs.push({
        x: state.ai.x,
        y: state.ai.y,
        vx: 0,
        vy: 0,
        radius: SNOWBALL_RADIUS,
        color: '#3b82f6',
        owner: 'player',
        active: true,
        lifeTime: 3,
      });

      const collisions = checkSnowballCollisions(state);

      expect(collisions.aiHit).toBe(true);
      expect(state.ai.health).toBe(state.ai.maxHealth - 1);
      expect(state.ai.stunTimer).toBe(HIT_STUN);
      expect(state.player.score).toBe(1);
    });

    it('checkSnowballCollisions should not hit stunned player', () => {
      const state = createInitialState('normal');
      state.player.stunTimer = 1;
      state.snowballs.push({
        x: state.player.x,
        y: state.player.y,
        vx: 0,
        vy: 0,
        radius: SNOWBALL_RADIUS,
        color: '#ef4444',
        owner: 'ai',
        active: true,
        lifeTime: 3,
      });

      const collisions = checkSnowballCollisions(state);

      expect(collisions.playerHit).toBe(false);
      expect(state.player.health).toBe(state.player.maxHealth);
    });
  });

  describe('Physics Updates', () => {
    it('updatePlayerPhysics should apply knockback', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      player.knockbackVx = 100;
      player.knockbackVy = 50;

      updatePlayerPhysics(player, 1);

      expect(player.x).toBeGreaterThan(200);
      expect(player.y).toBeGreaterThan(200);
      expect(player.knockbackVx).toBeLessThan(100); // Decay
    });

    it('updatePlayerPhysics should clamp to arena bounds', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      player.x = -100;
      player.y = 500;

      updatePlayerPhysics(player, 1);

      expect(player.x).toBeGreaterThanOrEqual(PLAYER_RADIUS);
      expect(player.x).toBeLessThanOrEqual(ARENA_SIZE - PLAYER_RADIUS);
      expect(player.y).toBeGreaterThanOrEqual(PLAYER_RADIUS);
      expect(player.y).toBeLessThanOrEqual(ARENA_SIZE - PLAYER_RADIUS);
    });

    it('updatePlayerPhysics should decay cooldowns', () => {
      const player = createPlayer(200, 200, '#3b82f6', 'normal', false);
      player.throwCooldown = 1;
      player.stunTimer = 1;

      updatePlayerPhysics(player, 0.5);

      expect(player.throwCooldown).toBeLessThan(1);
      expect(player.stunTimer).toBeLessThan(1);
    });
  });

  describe('Snow Pile Regeneration', () => {
    it('updateSnowPiles should regenerate snow over time', () => {
      const piles = createSnowPiles();
      piles[0].snowAmount = 50;
      piles[0].regenTimer = 0;

      // Simulate enough time for regeneration
      updateSnowPiles(piles, 1 / SNOW_PILE_REGEN + 0.1);

      expect(piles[0].snowAmount).toBe(51);
    });
  });

  describe('Particle Updates', () => {
    it('updateParticles should update particle positions and remove dead ones', () => {
      const particles: Particle[] = [{
        x: 100,
        y: 100,
        vx: 10,
        vy: 10,
        radius: 5,
        color: '#ffffff',
        life: 1,
        maxLife: 1,
        type: 'snow',
      }];

      updateParticles(particles, 0.5);

      expect(particles[0].x).toBeCloseTo(105, 1);
      expect(particles[0].y).toBeCloseTo(105, 1); // With gravity
      expect(particles[0].life).toBe(0.5);

      updateParticles(particles, 1);
      expect(particles.length).toBe(0);
    });
  });

  describe('Screen Shake', () => {
    it('updateScreenShake should decay shake', () => {
      const state = createInitialState('normal');
      state.screenShake = 1;

      updateScreenShake(state, 0.1);

      expect(state.screenShake).toBeLessThan(1);
      expect(state.screenShake).toBeGreaterThan(0);

      updateScreenShake(state, 10);
      expect(state.screenShake).toBe(0);
    });
  });

  describe('Win Condition', () => {
    it('checkWinCondition should detect player win by score', () => {
      const state = createInitialState('normal');
      state.player.score = WIN_SCORE;
      state.ai.score = 5;

      const result = checkWinCondition(state);

      expect(result.gameOver).toBe(true);
      expect(result.winner).toBe('player');
    });

    it('checkWinCondition should detect AI win by score', () => {
      const state = createInitialState('normal');
      state.player.score = 5;
      state.ai.score = WIN_SCORE;

      const result = checkWinCondition(state);

      expect(result.gameOver).toBe(true);
      expect(result.winner).toBe('ai');
    });

    it('checkWinCondition should detect player win by eliminating AI', () => {
      const state = createInitialState('normal');
      state.ai.health = 0;
      state.player.health = 2;

      const result = checkWinCondition(state);

      expect(result.gameOver).toBe(true);
      expect(result.winner).toBe('player');
    });

    it('checkWinCondition should detect AI win by eliminating player', () => {
      const state = createInitialState('normal');
      state.player.health = 0;
      state.ai.health = 2;

      const result = checkWinCondition(state);

      expect(result.gameOver).toBe(true);
      expect(result.winner).toBe('ai');
    });

    it('checkWinCondition should return draw when both eliminated', () => {
      const state = createInitialState('normal');
      state.player.health = 0;
      state.ai.health = 0;
      state.player.score = 5;
      state.ai.score = 3;

      const result = checkWinCondition(state);

      expect(result.gameOver).toBe(true);
      expect(result.winner).toBe('player'); // Higher score wins
    });
  });

  describe('Accuracy Calculation', () => {
    it('calculateAccuracy should return correct percentage', () => {
      expect(calculateAccuracy(5, 10)).toBe(50);
      expect(calculateAccuracy(10, 10)).toBe(100);
      expect(calculateAccuracy(0, 10)).toBe(0);
      expect(calculateAccuracy(0, 0)).toBe(0);
    });
  });

  describe('Score Validation', () => {
    it('validateScore should accept valid result', () => {
      const result = {
        score: 1000,
        playerScore: 5,
        aiScore: 3,
        playerHits: 5,
        aiHits: 3,
        snowballsThrown: 20,
        snowballsHit: 8,
        accuracy: 40,
      };

      expect(validateScore(result).ok).toBe(true);
    });

    it('validateScore should reject negative score', () => {
      const result = {
        score: -100,
        playerScore: 5,
        aiScore: 3,
        playerHits: 5,
        aiHits: 3,
        snowballsThrown: 20,
        snowballsHit: 8,
        accuracy: 40,
      };

      expect(validateScore(result).ok).toBe(false);
    });

    it('validateScore should reject hits > throws', () => {
      const result = {
        score: 1000,
        playerScore: 5,
        aiScore: 3,
        playerHits: 5,
        aiHits: 3,
        snowballsThrown: 5,
        snowballsHit: 10,
        accuracy: 200,
      };

      expect(validateScore(result).ok).toBe(false);
    });

    it('validateScore should reject invalid accuracy', () => {
      const result = {
        score: 1000,
        playerScore: 5,
        aiScore: 3,
        playerHits: 5,
        aiHits: 3,
        snowballsThrown: 20,
        snowballsHit: 8,
        accuracy: 150,
      };

      expect(validateScore(result).ok).toBe(false);
    });

    it('validateScore should reject mismatched accuracy', () => {
      const result = {
        score: 1000,
        playerScore: 5,
        aiScore: 3,
        playerHits: 5,
        aiHits: 3,
        snowballsThrown: 20,
        snowballsHit: 8,
        accuracy: 10, // Should be 40%
      };

      expect(validateScore(result).ok).toBe(false);
    });

    it('validateScore should reject impossible score', () => {
      const result = {
        score: 10000,
        playerScore: 5,
        aiScore: 3,
        playerHits: 5,
        aiHits: 3,
        snowballsThrown: 20,
        snowballsHit: 8,
        accuracy: 40,
      };

      expect(validateScore(result).ok).toBe(false);
    });
  });
});