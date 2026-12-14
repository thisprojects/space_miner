import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnWave, updateWaves } from '../js/game/waves.js';
import { createAsteroids } from '../js/game/asteroid.js';
import { Ship } from '../js/game/ship.js';
import { Stats } from '../js/game/stats.js';
import { State } from '../js/game/state.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';
import { WAVE_DELAY, WAVE_SAFE_DISTANCE, DIFFICULTY_MAX } from '../js/game/constants.js';

function setUp(difficulty = 0, seed = 1) {
  const ship = new Ship();
  ship.reset();
  const stats = new Stats();
  stats.reset();
  stats.set8(s.STATS_DIFFICULTY, difficulty);
  const random = new Random();
  random.seed(seed);
  return { ship, stats, random, asteroids: createAsteroids(), state: new State() };
}
const wave = (game) => spawnWave(game.asteroids, game.random, game.ship, game.stats);
const update = (g) => updateWaves(g.state, g.asteroids, g.random, g.ship, g.stats);
const active = (game) => game.asteroids.records.filter((asteroid) => asteroid.active);

test('a wave arrives only after the screen has been clear for a while', () => {
  const game = setUp();
  wave(game);
  for (let i = 0; i < 100; i++) update(game);
  assert.equal(active(game).length, 2);
  game.asteroids.clear();
  for (let i = 1; i < WAVE_DELAY; i++) update(game);
  assert.equal(active(game).length, 0);
  update(game);
  assert.equal(active(game).length, 2);
});

test('waves grow to three and no further', () => {
  for (const [difficulty, size] of [[0, 2], [2, 3], [DIFFICULTY_MAX, 3]]) {
    const game = setUp(difficulty);
    wave(game);
    assert.equal(active(game).length, size);
  }
});

test('asteroids come in on an edge, never near the ship, wherever it is', () => {
  const spots = [[128, 80], [0, 0], [0, 80], [128, 0], [255, 159], [3, 120], [200, 4]];
  for (let y = 0; y < 160; y += 3) spots.push([y & 31, y]); // all the way down the side
  for (const [x, y] of spots) {
    const game = setUp(DIFFICULTY_MAX, x + y + 1);
    game.ship.set16(s.SHIP_X, x << 8);
    game.ship.set16(s.SHIP_Y, y << 8);
    for (let i = 0; i < 200; i++) {
      game.asteroids.clear();
      wave(game);
      for (const asteroid of active(game)) {
        assert.ok(asteroid.x === 0 || asteroid.y === 0);
        const across = Math.min((asteroid.x - x) & 255, (x - asteroid.x) & 255);
        const down = Math.min((asteroid.y - y + 160) % 160, (y - asteroid.y + 160) % 160);
        assert.ok(Math.max(across, down) > WAVE_SAFE_DISTANCE, `${asteroid.x},${asteroid.y}`);
      }
    }
  }
});

test('asteroids get faster by quarters, to a limit', () => {
  const speeds = [0, 4, 8, 12, DIFFICULTY_MAX].map((difficulty) => {
    const game = setUp(difficulty, 42);
    wave(game);
    const asteroid = active(game)[0];
    return Math.hypot(asteroid.s16(s.AST_DX), asteroid.s16(s.AST_DY));
  });
  assert.ok(speeds[0] < speeds[1] && speeds[1] < speeds[2] && speeds[2] < speeds[3]);
  assert.equal(speeds[3], speeds[4]);
  assert.ok(speeds[3] / speeds[0] > 1.6 && speeds[3] / speeds[0] <= 1.76);
});

test('the same seed gives the same waves', () => {
  const run = (seed) => {
    const game = setUp(3, seed);
    wave(game);
    return [...game.asteroids.bytes];
  };
  assert.deepEqual(run(9), run(9));
  assert.notDeepEqual(run(9), run(10));
});
