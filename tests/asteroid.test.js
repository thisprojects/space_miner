import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAsteroids, spawnAsteroid, updateAsteroids, ALL_QUARTERS,
} from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';

const seeded = (seed) => {
  const random = new Random();
  random.seed(seed);
  return random;
};

// One asteroid with a chosen position and velocity, after one update.
function moved(x, y, dx, dy) {
  const asteroid = spawnAsteroid(createAsteroids(), seeded(1), x, y);
  asteroid.set16(s.AST_DX, dx);
  asteroid.set16(s.AST_DY, dy);
  asteroid.update();
  return [asteroid.x, asteroid.y];
}

test('the record matches the planned layout', () => {
  assert.deepEqual(
    [s.AST_FLAGS, s.AST_X, s.AST_Y, s.AST_DX, s.AST_DY, s.AST_ANGLE, s.AST_SIZE],
    [0, 1, 3, 5, 7, 9, 16],
  );
  assert.ok(s.AST_OUTLINES < s.AST_SIZE);
});

test('a new asteroid is whole, active and where it was put', () => {
  const asteroid = spawnAsteroid(createAsteroids(), seeded(7), 40, 150);
  assert.ok(asteroid.active);
  assert.deepEqual([asteroid.x, asteroid.y, asteroid.mask], [40, 150, ALL_QUARTERS]);
  assert.ok(asteroid.angle < 32);
  for (let position = 0; position < 4; position++) assert.ok(asteroid.outline(position) < 4);
});

test('every new asteroid moves, no faster than half a pixel per update', () => {
  const random = seeded(3);
  for (let i = 0; i < 500; i++) {
    const asteroid = spawnAsteroid(createAsteroids(), random, 0, 0);
    const dx = asteroid.s16(s.AST_DX);
    const dy = asteroid.s16(s.AST_DY);
    assert.ok(dx !== 0 || dy !== 0);
    assert.ok(Math.abs(dx) <= 127 && Math.abs(dy) <= 127);
  }
});

test('position wraps at all four edges', () => {
  assert.equal(moved(255, 80, 0x100, 0)[0], 0);
  assert.equal(moved(0, 80, -0x100, 0)[0], 255);
  assert.equal(moved(10, 159, 0, 0x100)[1], 0);
  assert.equal(moved(10, 0, 0, -0x100)[1], 159);
});

test('rotation steps once every period, either way, and wraps', () => {
  for (const [step, from, to] of [[1, 31, 0], [31, 0, 31]]) {
    const asteroid = spawnAsteroid(createAsteroids(), seeded(1), 0, 0);
    asteroid.set8(s.AST_SPIN_STEP, step);
    asteroid.set8(s.AST_ANGLE, from);
    const period = asteroid.u8(s.AST_SPIN_PERIOD);
    assert.ok(period >= 4 && period <= 7);
    for (let i = 1; i < period; i++) asteroid.update();
    assert.equal(asteroid.angle, from);
    asteroid.update();
    assert.equal(asteroid.angle, to);
    for (let i = 0; i < period; i++) asteroid.update();
    assert.equal(asteroid.angle, (to + step) & 31);
  }
});

test('spawning into a full pool does nothing', () => {
  const asteroids = createAsteroids();
  const random = seeded(5);
  for (let i = 0; i < 8; i++) assert.ok(spawnAsteroid(asteroids, random, i, i));
  const before = [...asteroids.bytes];
  const state = random.u16(0);
  assert.equal(spawnAsteroid(asteroids, random, 100, 100), null);
  assert.deepEqual([...asteroids.bytes], before);
  assert.equal(random.u16(0), state);
});

test('the same seed gives the same asteroids and movement', () => {
  const play = (seed) => {
    const asteroids = createAsteroids();
    const random = seeded(seed);
    for (let i = 0; i < 4; i++) spawnAsteroid(asteroids, random, i * 60, i * 40);
    for (let i = 0; i < 1000; i++) updateAsteroids(asteroids);
    return [...asteroids.bytes];
  };
  assert.deepEqual(play(1234), play(1234));
  assert.notDeepEqual(play(1234), play(4321));
});
