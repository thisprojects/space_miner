import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRockets, updateRockets, blastRockets } from '../js/game/rocket.js';
import { createOre } from '../js/game/ore.js';
import { quartersWithin, quarterAt } from '../js/game/collision.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';
import { BLAST_RADIUS, ASTEROID_HIT_RADIUS } from '../js/game/constants.js';
import { BLAST_WIDTH, QUARTER_CENTRE } from '../js/game/tables.js';

function place(asteroids, x, y, angle = 0) {
  const asteroid = spawnAsteroid(asteroids, new Random(), x, y);
  asteroid.set8(s.AST_ANGLE, angle);
  return asteroid;
}
// The middle of position 0 (top right, at angle 0).
const [OUT_X, OUT_Y] = [QUARTER_CENTRE[4 * 2], QUARTER_CENTRE[4 * 2 + 1]];

test('the table is a circle of the blast radius', () => {
  assert.equal(BLAST_WIDTH.length, BLAST_RADIUS + 1);
  assert.equal(BLAST_WIDTH[0], BLAST_RADIUS);
  BLAST_WIDTH.forEach((dx, dy) => assert.ok(Math.abs(Math.hypot(dx, dy) - BLAST_RADIUS) < 1.5));
});

test('a quarter breaks on and inside the radius, and not outside it', () => {
  const asteroid = place(createAsteroids(), 100, 80);
  const [x, y] = [100 + OUT_X, 80 + OUT_Y];
  for (const [dx, dy] of [[0, 0], [BLAST_RADIUS, 0], [0, -BLAST_RADIUS]]) {
    assert.ok(quartersWithin(asteroid, x + dx, y + dy) & 1, `${dx},${dy}`);
  }
  for (const [dx, dy] of [[BLAST_RADIUS + 1, 0], [0, -BLAST_RADIUS - 1], [9, -9]]) {
    assert.equal(quartersWithin(asteroid, x + dx, y + dy) & 1, 0, `${dx},${dy}`);
  }
});

test('a blast at the centre takes all four, and only those present', () => {
  const asteroid = place(createAsteroids(), 100, 80);
  assert.equal(quartersWithin(asteroid, 100, 80), 0x0f);
  asteroid.set8(s.AST_MASK, 0x06);
  assert.equal(quartersWithin(asteroid, 100, 80), 0x06);
});

test('whatever a rocket strikes is within its blast, at every angle', () => {
  const asteroids = createAsteroids();
  const asteroid = place(asteroids, 100, 80);
  for (let angle = 0; angle < 32; angle++) {
    asteroid.set8(s.AST_ANGLE, angle);
    for (let y = -15; y <= 15; y++) {
      for (let x = -15; x <= 15; x++) {
        const position = quarterAt(asteroid, 100 + x, 80 + y);
        if (position < 0 || Math.hypot(x, y) < ASTEROID_HIT_RADIUS - 1) continue;
        assert.ok(quartersWithin(asteroid, 100 + x, 80 + y) & (1 << position), `${angle}: ${x},${y}`);
      }
    }
  }
});

test('blasts reach across the edges', () => {
  const asteroid = place(createAsteroids(), 2, 3);
  assert.equal(quartersWithin(asteroid, 250, 155), 0x08); // the top left quarter
});

test('a rocket breaks every asteroid in reach, once', () => {
  const asteroids = createAsteroids();
  const near = [place(asteroids, 100, 80), place(asteroids, 128, 80)];
  const far = place(asteroids, 200, 80);
  const rockets = createRockets();
  const rocket = rockets.allocate();
  rocket.aim(114, 80, 114, 80); // goes off where it is
  updateRockets(rockets, asteroids, createOre());
  blastRockets(rockets, asteroids, createOre(), new Random());
  assert.ok(near.every((asteroid) => asteroid.mask !== 0x0f));
  assert.equal(far.mask, 0x0f);
  const after = [...asteroids.bytes];
  updateRockets(rockets, asteroids, createOre()); // frees it
  blastRockets(rockets, asteroids, createOre(), new Random());
  assert.deepEqual([...asteroids.bytes], after);
  assert.equal(rockets.activeCount(), 0);
});
