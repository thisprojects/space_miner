import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOre, spawnOre, collectOre, Cargo } from '../js/game/ore.js';
import { Random } from '../js/game/random.js';
import { Ship } from '../js/game/ship.js';
import * as s from '../js/game/structs.js';
import { ORE_COLLECT_RADIUS as REACH } from '../js/game/constants.js';

function setUp(x = 128, y = 80) {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_X, x << 8);
  ship.set16(s.SHIP_Y, y << 8);
  return { ship, pool: createOre(), cargo: new Cargo() };
}
const carried = (cargo) => [0, 1, 2, 3].map((type) => cargo.digits(type));
function place(pool, x, y, type = 0) {
  const ore = spawnOre(pool, new Random(), x, y);
  ore.set8(s.ORE_TYPE, type);
  return ore;
}

test('touching ore removes it and adds to the count for its type', () => {
  const { ship, pool, cargo } = setUp();
  place(pool, 128, 80, 2);
  place(pool, 128 + REACH, 80 - REACH, 3);
  place(pool, 125, 82, 2);
  collectOre(pool, ship, cargo);
  assert.equal(pool.activeCount(), 0);
  assert.deepEqual(carried(cargo), [0, 0, 2, 1]);
});

test('a near miss leaves it', () => {
  const { ship, pool, cargo } = setUp();
  place(pool, 128 + REACH + 1, 80);
  place(pool, 128, 80 - REACH - 1);
  collectOre(pool, ship, cargo);
  assert.equal(pool.activeCount(), 2);
  assert.deepEqual(carried(cargo), [0, 0, 0, 0]);
});

test('it reaches across the edges', () => {
  const { ship, pool, cargo } = setUp(2, 1);
  place(pool, 253, 157);
  collectOre(pool, ship, cargo);
  assert.equal(cargo.digits(0), 1);
});

test('counts are decimal digits, past 255 and up to 9999', () => {
  const cargo = new Cargo();
  for (let count = 1; count <= 10005; count++) {
    cargo.add(1);
    assert.equal(cargo.digits(1).toString(16), String(Math.min(count, 9999)));
  }
  assert.deepEqual([cargo.digits(0), cargo.digits(2)], [0, 0]);
});

test('clearing loses everything carried', () => {
  const cargo = new Cargo();
  for (let type = 0; type < 4; type++) cargo.add(type);
  cargo.clear();
  assert.deepEqual(carried(cargo), [0, 0, 0, 0]);
});
