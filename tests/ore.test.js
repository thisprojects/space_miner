import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOre, spawnOre, updateOre } from '../js/game/ore.js';
import { createRockets, updateRockets, blastRockets } from '../js/game/rocket.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';
import { ORE_LIFETIME } from '../js/game/constants.js';
import { ORE_SHAPE, ORE_TYPES, ORE_DOTS } from '../js/game/tables.js';
import { Screen } from '../js/platform/screen.js';
import { drawOre } from '../js/platform/render.js';

const seeded = (seed) => {
  const random = new Random();
  random.seed(seed);
  return random;
};
const pieces = (pool) => pool.records.filter((ore) => ore.active);

// Fires a rocket from x, y to the mark, and runs it until its blast is over.
function fire(asteroids, ore, x, markX, y = 80) {
  const rockets = createRockets();
  const rocket = rockets.allocate();
  rocket.aim(x, y, markX, y);
  const random = seeded(9);
  while (!rocket.exploded) {
    updateRockets(rockets, asteroids, ore);
    blastRockets(rockets, asteroids, ore, random);
  }
  return rocket.x;
}

test('all four types turn up about equally, drifting slowly', () => {
  const random = seeded(1);
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 400; i++) {
    const ore = spawnOre(createOre(), random, 10, 10);
    counts[ore.type]++;
    assert.ok(Math.abs(ore.s16(s.ORE_DX)) <= 31 && Math.abs(ore.s16(s.ORE_DY)) <= 31);
  }
  assert.ok(counts.every((count) => count > 60), `${counts}`);
});

test('the four shapes differ and stay within two pixels', () => {
  assert.equal(ORE_SHAPE.length, ORE_TYPES * ORE_DOTS * 2);
  const shapes = new Set();
  for (let type = 0; type < ORE_TYPES; type++) {
    shapes.add(String(ORE_SHAPE.slice(type * 16, type * 16 + 16)));
  }
  assert.equal(shapes.size, 4);
  assert.ok(ORE_SHAPE.every((value) => Math.abs(value) <= 2));
});

test('a piece disappears after its lifetime, and wraps while it lasts', () => {
  const pool = createOre();
  const ore = spawnOre(pool, seeded(1), 255, 159);
  ore.set16(s.ORE_DX, 0x100);
  ore.set16(s.ORE_DY, 0x100);
  updateOre(pool);
  assert.deepEqual([ore.x, ore.y], [0, 0]);
  for (let i = 2; i < ORE_LIFETIME; i++) updateOre(pool);
  assert.ok(ore.active);
  updateOre(pool);
  assert.equal(ore.active, false);
});

test('a full pool releases nothing and uses no random numbers', () => {
  const pool = createOre();
  const random = seeded(2);
  for (let i = 0; i < 8; i++) assert.ok(spawnOre(pool, random, 0, 0));
  const state = random.u16(0);
  assert.equal(spawnOre(pool, random, 0, 0), null);
  assert.equal(random.u16(0), state);
});

test('each quarter shot off releases one piece where it was', () => {
  const asteroids = createAsteroids();
  spawnAsteroid(asteroids, seeded(3), 100, 80).set8(s.AST_ANGLE, 0);
  const ore = createOre();
  fire(asteroids, ore, 100, 100);
  assert.equal(asteroids.activeCount(), 0);
  assert.deepEqual(pieces(ore).map((o) => [o.x > 100, o.y > 80]),
    [[true, false], [true, true], [false, true], [false, false]]);
});

test('a blast destroys loose ore in reach, and no further', () => {
  const ore = createOre();
  spawnOre(ore, seeded(4), 150, 80);
  const far = spawnOre(ore, seeded(5), 150, 120);
  fire(createAsteroids(), ore, 150, 150);
  assert.deepEqual(pieces(ore), [far]);
});

test('a rocket goes off on a piece in its way and destroys it', () => {
  for (const [x, markX, at] of [[100, 200, 148], [240, 60, 8]]) {
    const ore = createOre();
    spawnOre(ore, seeded(6), at + 2, 81);
    assert.ok(Math.abs(fire(createAsteroids(), ore, x, markX) - at) <= 4);
    assert.equal(ore.activeCount(), 0);
  }
});

test('ore is drawn without line pixels and erased completely, across edges', () => {
  for (const [x, y] of [[100, 80], [0, 0], [255, 159]]) {
    for (let type = 0; type < 4; type++) {
      const ore = spawnOre(createOre(), seeded(1), x, y);
      ore.set8(s.ORE_TYPE, type);
      const screen = new Screen();
      drawOre(screen, ore);
      assert.ok(screen.drawing.bitmap.some((value) => value));
      assert.equal(screen.linePixels, 0);
      assert.ok(screen.drawing.bitmap.slice(160 * 32).every((value) => value === 0));
      screen.erase();
      assert.ok(screen.drawing.bitmap.every((value) => value === 0), `${type} at ${x},${y}`);
    }
  }
});
