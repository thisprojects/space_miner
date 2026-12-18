// The Tank's plough: its front corners break quarters for nothing; everything else hurts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collideShip, blastShip } from '../js/game/damage.js';
import { Ship } from '../js/game/ship.js';
import { Fleet } from '../js/game/shiptype.js';
import { Cargo, createOre } from '../js/game/ore.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { createRockets, updateRockets } from '../js/game/rocket.js';
import { Random } from '../js/game/random.js';
import { Game } from '../js/game/game.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { EFFECT_TABLE, SHIP_OUTLINES } from '../js/game/tables.js';
import { STATE_PLAYING } from '../js/game/state.js';
import * as s from '../js/game/structs.js';
import {
  HULL_MAX, BLAST_RADIUS, COLLISION_DAMAGE, BLAST_DAMAGE, SAFE_UPDATES, SHIP_RADIUS, EFFECT_PLOUGH,
  SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, ANGLE_STEPS, SHIP_OUTLINE_SIZE,
} from '../js/game/constants.js';

// A ship at 128, 80 in the given type, pointing up, with 2 of each ore aboard.
function setUp(type) {
  const fleet = new Fleet();
  fleet.reset();
  fleet.own(type);
  fleet.fly(type);
  const ship = new Ship();
  ship.reset();
  const cargo = new Cargo();
  cargo.add(2);
  return { fleet, ship, cargo, asteroids: createAsteroids(), rockets: createRockets() };
}
const put = (asteroids, x, y) => {
  const asteroid = spawnAsteroid(asteroids, new Random(), x, y);
  asteroid.set8(s.AST_ANGLE, 0);
  return asteroid;
};
const FRONT = [128, 63]; // only the front corners reach it
const TAIL = [128, 97]; // only the tail corners
const SIDE = [146, 80];
const ORE = (cargo) => [0, 1, 2, 3].map((type) => cargo.digits(type));

test('the front corners alone break a quarter, for nothing', () => {
  const t = setUp(SHIP_TANK);
  const asteroid = put(t.asteroids, ...FRONT);
  const ore = ORE(t.cargo);
  assert.equal(collideShip(t.ship, t.asteroids, t.cargo, t.fleet), false, 'no crash, no debris');
  assert.ok(asteroid.mask !== 0x0f, 'a quarter broke off');
  assert.deepEqual([t.ship.hull, ORE(t.cargo), t.ship.u8(s.SHIP_SAFE)], [HULL_MAX, ore, 0]);
  assert.equal(t.fleet.ploughed, true);
});

test('the same hit in a Scout or a Hauler is a crash', () => {
  for (const type of [SHIP_SCOUT, SHIP_HAULER]) {
    const t = setUp(type);
    put(t.asteroids, ...FRONT);
    assert.equal(collideShip(t.ship, t.asteroids, t.cargo, t.fleet), true);
    assert.equal(t.ship.hull, HULL_MAX - COLLISION_DAMAGE);
    assert.equal(t.fleet.ploughed, false);
  }
});

test('ploughing two quarters in successive updates costs nothing, and there is no pause', () => {
  const t = setUp(SHIP_TANK);
  const asteroid = put(t.asteroids, ...FRONT);
  collideShip(t.ship, t.asteroids, t.cargo, t.fleet);
  const first = asteroid.mask;
  collideShip(t.ship, t.asteroids, t.cargo, t.fleet);
  assert.ok(asteroid.mask !== first || !asteroid.active, 'another quarter went');
  assert.equal(t.ship.hull, HULL_MAX);
  assert.equal(t.ship.u8(s.SHIP_SAFE), 0);
});

test('a tail corner or the side damages the Tank, once, as for any ship', () => {
  for (const at of [TAIL, SIDE]) {
    const t = setUp(SHIP_TANK);
    put(t.asteroids, ...at);
    assert.equal(collideShip(t.ship, t.asteroids, t.cargo, t.fleet), true, String(at));
    assert.equal(t.ship.hull, HULL_MAX - COLLISION_DAMAGE);
    assert.equal(t.ship.u8(s.SHIP_SAFE), SAFE_UPDATES);
    assert.equal(t.fleet.ploughed, false);
    collideShip(t.ship, t.asteroids, t.cargo, t.fleet);
    assert.equal(t.ship.hull, HULL_MAX - COLLISION_DAMAGE, 'once');
  }
});

test('the plough and the body at once: the body counts', () => {
  const t = setUp(SHIP_TANK);
  put(t.asteroids, 128, 80); // on the ship's middle
  assert.equal(collideShip(t.ship, t.asteroids, t.cargo, t.fleet), true);
  assert.equal(t.ship.hull, HULL_MAX - COLLISION_DAMAGE);
});

test('behind the pause the plough still breaks quarters', () => {
  const t = setUp(SHIP_TANK);
  put(t.asteroids, ...TAIL);
  collideShip(t.ship, t.asteroids, t.cargo, t.fleet); // damaged: the pause begins
  const asteroid = put(t.asteroids, ...FRONT);
  collideShip(t.ship, t.asteroids, t.cargo, t.fleet);
  assert.ok(asteroid.mask !== 0x0f);
  assert.equal(t.ship.hull, HULL_MAX - COLLISION_DAMAGE, 'and nothing more is lost');
});

test('a rocket blast hurts the Tank in full, wherever it goes off', () => {
  const r = BLAST_RADIUS - 4;
  for (const [x, y] of [[128, 80 - r], [128 + r, 80], [128, 80 + r]]) { // front, side, back
    const t = setUp(SHIP_TANK);
    t.rockets.allocate().aim(x, y, x, y);
    updateRockets(t.rockets, createAsteroids(), createOre());
    blastShip(t.ship, t.rockets, t.cargo);
    assert.equal(t.ship.hull, HULL_MAX - BLAST_DAMAGE, `${x},${y}`);
  }
});

test('the Tank\'s outline is flat at the front and inside the radius at every angle', () => {
  const at = SHIP_TANK * SHIP_OUTLINE_SIZE;
  assert.deepEqual(Array.from(SHIP_OUTLINES.subarray(at, at + 18)),
    [-4, -7, 4, -7, 9, 3, 5, 8, -5, 8, -9, 3, -9, 3, -9, 3, -4, -7]);
  for (let angle = 0; angle < ANGLE_STEPS; angle++) {
    for (let v = 0; v < 18; v += 2) {
      const x = SHIP_OUTLINES[at + angle * 18 + v];
      const y = SHIP_OUTLINES[at + angle * 18 + v + 1];
      assert.ok(Math.abs(x) <= SHIP_RADIUS && Math.abs(y) <= SHIP_RADIUS, `angle ${angle}`);
    }
  }
});

test('the plough crunches once for each update, and a crash does not', () => {
  for (const [at, crunch] of [[FRONT, true], [TAIL, false]]) {
    const game = new Game(new Random());
    game.state.set8(s.STATE_CURRENT, STATE_PLAYING);
    game.stats.set8(s.STATS_FUEL, 80);
    game.fleet.own(SHIP_TANK);
    game.fleet.fly(SHIP_TANK);
    const effects = new Effects();
    effects.reset();
    updateEvents(game.heard, effects, EFFECT_TABLE, game);
    effects.reset();
    const asteroids = game.asteroids;
    put(asteroids, ...at);
    collideShip(game.ship, asteroids, game.cargo, game.fleet);
    updateEvents(game.heard, effects, EFFECT_TABLE, game);
    const heard = [0, 1, 2].map((c) => effects.u8(s.SND_CHANNELS + c * s.CHAN_SIZE + s.CHAN_EFFECT) - 1);
    assert.equal(heard.includes(EFFECT_PLOUGH), crunch);
  }
});

test('a new game flies the Scout, with no plough', () => {
  const fleet = new Fleet();
  fleet.reset();
  assert.equal(fleet.plough, false);
  fleet.own(SHIP_TANK);
  fleet.fly(SHIP_TANK);
  assert.equal(fleet.plough, true);
  fleet.reset();
  assert.deepEqual([fleet.plough, fleet.ploughed], [false, false]);
});

// A fresh field of asteroids, each with its front-touching quarter, one at a time.
const pieces = (ore) => ore.records.filter((piece) => piece.active).length;

test('every other ploughed quarter drops a piece of ore, the first one does', () => {
  const t = setUp(SHIP_TANK);
  const ore = createOre();
  const random = new Random();
  const dropped = [];
  for (let n = 0; n < 4; n++) {
    t.asteroids.clear();
    put(t.asteroids, ...FRONT);
    const before = pieces(ore);
    collideShip(t.ship, t.asteroids, t.cargo, t.fleet, ore, random);
    dropped.push(pieces(ore) - before);
  }
  assert.deepEqual(dropped, [1, 0, 1, 0]);
  assert.equal(t.ship.hull, HULL_MAX, 'and no damage');
});

test('the piece is where a rocket\'s would be: the middle of the quarter', () => {
  const t = setUp(SHIP_TANK);
  const ore = createOre();
  const asteroid = put(t.asteroids, ...FRONT);
  collideShip(t.ship, t.asteroids, t.cargo, t.fleet, ore, new Random());
  const piece = ore.records.find((p) => p.active);
  assert.ok(Math.abs(piece.x - FRONT[0]) <= 9 && Math.abs(piece.y - FRONT[1]) <= 9);
  assert.ok(asteroid.mask !== 0x0f);
});

test('a crash drops no ore, in a Tank or any ship', () => {
  for (const at of [TAIL, SIDE]) {
    const t = setUp(SHIP_TANK);
    const ore = createOre();
    put(t.asteroids, ...at);
    collideShip(t.ship, t.asteroids, t.cargo, t.fleet, ore, new Random());
    assert.equal(pieces(ore), 0);
  }
  const scout = setUp(SHIP_SCOUT);
  const ore = createOre();
  put(scout.asteroids, ...FRONT);
  collideShip(scout.ship, scout.asteroids, scout.cargo, scout.fleet, ore, new Random());
  assert.equal(pieces(ore), 0);
});
