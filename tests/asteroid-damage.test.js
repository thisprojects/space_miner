import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAsteroids, spawnAsteroid, damageAsteroid, updateAsteroids,
} from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';
import { SIN_TABLE, SPLIT_TABLE } from '../js/game/tables.js';

function setUp(mask = 0x0f, angle = 0) {
  const asteroids = createAsteroids();
  const asteroid = spawnAsteroid(asteroids, new Random(), 100, 80);
  asteroid.set8(s.AST_MASK, mask);
  asteroid.set8(s.AST_ANGLE, angle);
  return { asteroids, asteroid };
}

const masks = (asteroids) => asteroids.records.filter((a) => a.active).map((a) => a.mask);

test('every mask and hit leaves the right quarters', () => {
  for (let mask = 1; mask <= 15; mask++) {
    for (let hit = 0; hit <= 15; hit++) {
      const { asteroids, asteroid } = setUp(mask);
      assert.equal(damageAsteroid(asteroids, asteroid, hit), mask & hit);
      const left = mask & ~hit;
      let expected = left ? [left] : [];
      if (hit & mask && left === 0b0101) expected = [0b0001, 0b0100];
      if (hit & mask && left === 0b1010) expected = [0b0010, 0b1000];
      assert.deepEqual(masks(asteroids), expected, `mask ${mask}, hit ${hit}`);
    }
  }
});

test('the split table only splits the two diagonal masks', () => {
  assert.deepEqual([...SPLIT_TABLE].map((v, mask) => [mask, v]).filter(([, v]) => v),
    [[5, 4], [10, 8]]);
});

test('separated quarters keep their look and drift apart, at any angle', () => {
  for (const [hit, first] of [[0b1010, 0], [0b0101, 1]]) {
    for (let angle = 0; angle < 32; angle++) {
      const { asteroids, asteroid } = setUp(0x0f, angle);
      const before = [...asteroids.bytes.slice(0, s.AST_SIZE)];
      const speed = [asteroid.s16(s.AST_DX), asteroid.s16(s.AST_DY)];
      damageAsteroid(asteroids, asteroid, hit);
      const other = asteroids.records[1];
      for (const offset of [s.AST_X, s.AST_Y, s.AST_ANGLE, s.AST_SPIN_STEP, s.AST_OUTLINES]) {
        assert.equal(other.u8(offset), before[offset]);
      }
      // The push on each is towards the middle of its own quarter.
      for (const [piece, position] of [[asteroid, first], [other, first + 2]]) {
        const heading = (angle + position * 8 + 4) & 31;
        const push = [piece.s16(s.AST_DX) - speed[0], piece.s16(s.AST_DY) - speed[1]];
        assert.ok(push[0] * SIN_TABLE[heading] >= 0);
        assert.ok(push[1] * -SIN_TABLE[(heading + 8) & 31] >= 0);
        assert.ok(Math.abs(push[0]) + Math.abs(push[1]) >= 60);
      }
      for (let i = 0; i < 50; i++) updateAsteroids(asteroids);
      assert.ok(asteroid.x !== other.x || asteroid.y !== other.y);
    }
  }
});

test('with the pool full the pair stays joined', () => {
  const { asteroids, asteroid } = setUp();
  while (spawnAsteroid(asteroids, new Random(), 0, 0));
  const speed = asteroid.s16(s.AST_DX);
  assert.equal(damageAsteroid(asteroids, asteroid, 0b1010), 0b1010);
  assert.equal(asteroid.mask, 0b0101);
  assert.equal(asteroid.s16(s.AST_DX), speed);
});

test('removing the last quarter frees the record', () => {
  const { asteroids, asteroid } = setUp(0b0100);
  damageAsteroid(asteroids, asteroid, 0b0100);
  assert.equal(asteroids.activeCount(), 0);
  assert.equal(asteroid.active, false);
});
