import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collideShip, blastShip } from '../js/game/damage.js';
import { Ship } from '../js/game/ship.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { createRockets, updateRockets, launchRocket } from '../js/game/rocket.js';
import { createOre, spawnOre, collectOre, Cargo } from '../js/game/ore.js';
import { Laser } from '../js/game/laser.js';
import { Random } from '../js/game/random.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import {
  HULL_MAX, BAR_STEPS, COLLISION_DAMAGE, BLAST_DAMAGE, SAFE_UPDATES, BLAST_RADIUS,
} from '../js/game/constants.js';

function setUp() {
  const ship = new Ship();
  ship.reset();
  const cargo = new Cargo();
  cargo.add(2);
  return { ship, cargo, asteroids: createAsteroids(), rockets: createRockets() };
}
const put = (asteroids, x, y) => {
  const asteroid = spawnAsteroid(asteroids, new Random(), x, y);
  asteroid.set8(s.AST_ANGLE, 0);
  return asteroid;
};
const still = new keys.Input();

// A rocket that goes off at x, y.
function burst(rockets, x, y) {
  rockets.allocate().aim(x, y, x, y);
  updateRockets(rockets, createAsteroids(), createOre());
}

test('a new ship has a full hull', () => {
  assert.equal(setUp().ship.hull, HULL_MAX);
  assert.equal(HULL_MAX, BAR_STEPS);
});

test('flying into a quarter breaks it off and damages the hull, with no ore', () => {
  const { ship, cargo, asteroids } = setUp();
  const asteroid = put(asteroids, 128, 58); // just above the nose
  collideShip(ship, asteroids, cargo);
  assert.equal(ship.hull, HULL_MAX - COLLISION_DAMAGE);
  assert.ok(asteroid.mask !== 0x0f);
});

test('an asteroid that does not reach the ship is harmless', () => {
  for (const [x, y] of [[128, 50], [155, 80], [128, 110], [151, 60]]) {
    const { ship, cargo, asteroids } = setUp();
    put(asteroids, x, y);
    collideShip(ship, asteroids, cargo);
    assert.equal(ship.hull, HULL_MAX, `${x},${y}`);
  }
});

test('one crash counts once, however long they overlap', () => {
  const { ship, cargo, asteroids } = setUp();
  const asteroid = put(asteroids, 128, 80); // right on the ship
  for (let update = 0; update < SAFE_UPDATES; update++) {
    ship.update(still);
    collideShip(ship, asteroids, cargo);
  }
  assert.equal(ship.hull, HULL_MAX - COLLISION_DAMAGE);
  ship.update(still);
  collideShip(ship, asteroids, cargo);
  assert.equal(ship.hull, HULL_MAX - 2 * COLLISION_DAMAGE);
  assert.ok(asteroid.active);
});

test('a blast damages a ship inside it, once, and not one outside', () => {
  const { ship, cargo, rockets } = setUp();
  burst(rockets, 128 + BLAST_RADIUS + 1, 80);
  blastShip(ship, rockets, cargo);
  assert.equal(ship.hull, HULL_MAX);
  rockets.clear();
  burst(rockets, 128 + BLAST_RADIUS, 80);
  blastShip(ship, rockets, cargo);
  assert.equal(ship.hull, HULL_MAX - BLAST_DAMAGE);
  updateRockets(rockets, createAsteroids(), createOre()); // the rocket is gone
  blastShip(ship, rockets, cargo);
  assert.equal(ship.hull, HULL_MAX - BLAST_DAMAGE);
});

test('the third blast destroys the ship', () => {
  const { ship, cargo, rockets } = setUp();
  for (let i = 0; i < 3; i++) {
    assert.ok(ship.active);
    rockets.clear();
    burst(rockets, 128, 80);
    blastShip(ship, rockets, cargo);
  }
  assert.deepEqual([ship.active, ship.hull], [false, 0]);
});

test('the fourth collision destroys the ship', () => {
  const { ship, cargo, asteroids } = setUp();
  for (let i = 0; i < 4; i++) {
    assert.ok(ship.active);
    asteroids.clear();
    put(asteroids, 128, 80);
    ship.set8(s.SHIP_SAFE, 0);
    collideShip(ship, asteroids, cargo);
  }
  assert.equal(ship.active, false);
});

test('a destroyed ship cannot move, aim, fire or collect', () => {
  const { ship, cargo, rockets } = setUp();
  const laser = new Laser();
  laser.set8(s.LASER_FLAGS, s.FLAG_LASER_MARKED);
  ship.damage(HULL_MAX);
  const thrust = new keys.Input();
  thrust.set8(keys.INPUT_HELD, keys.ACTION_UP);
  thrust.set8(keys.INPUT_PRESSED, keys.ACTION_LASER);
  const before = [...ship.bytes];
  ship.update(thrust);
  laser.update(thrust, ship);
  assert.deepEqual([...ship.bytes], before);
  assert.equal(laser.on, false);
  assert.equal(launchRocket(rockets, ship, laser), null);
  const ore = createOre();
  spawnOre(ore, new Random(), 128, 80);
  collectOre(ore, ship, cargo);
  assert.equal(ore.activeCount(), 1);
});

const held = (cargo) => [0, 1, 2, 3].map((type) => cargo.digits(type));

test('each hit, by collision or blast, costs one of each ore aboard', () => {
  const { ship, cargo, asteroids, rockets } = setUp();
  cargo.clear();
  for (let i = 0; i < 10; i++) cargo.add(0); // ten, so that the digits borrow
  cargo.add(1);
  cargo.add(3);
  cargo.add(3);
  put(asteroids, 128, 80);
  collideShip(ship, asteroids, cargo);
  assert.deepEqual(held(cargo), [0x09, 0, 0, 1]);
  collideShip(ship, asteroids, cargo); // still safe, so nothing more is lost
  assert.deepEqual(held(cargo), [0x09, 0, 0, 1]);
  burst(rockets, 128, 80);
  blastShip(ship, rockets, cargo);
  assert.deepEqual(held(cargo), [0x08, 0, 0, 0]);
});
