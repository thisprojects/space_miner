import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRockets, launchRocket, updateRockets } from '../js/game/rocket.js';
import { createOre } from '../js/game/ore.js';
import { quarterAt } from '../js/game/collision.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import { Ship } from '../js/game/ship.js';
import { Laser } from '../js/game/laser.js';
import * as s from '../js/game/structs.js';
import { ROCKET_SPEED, ROCKET_RANGE, MAX_ROCKETS } from '../js/game/constants.js';

function setUp(markX, markY, { x = 128, y = 80, marked = true } = {}) {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_X, x << 8);
  ship.set16(s.SHIP_Y, y << 8);
  const laser = new Laser();
  if (marked) laser.set8(s.LASER_FLAGS, s.FLAG_LASER_MARKED);
  laser.set8(s.LASER_X, markX);
  laser.set8(s.LASER_Y, markY);
  return { ship, laser, rockets: createRockets(), asteroids: createAsteroids() };
}

function place(asteroids, x, y, { mask = 0x0f, angle = 0 } = {}) {
  const asteroid = spawnAsteroid(asteroids, new Random(), x, y);
  asteroid.set8(s.AST_MASK, mask);
  asteroid.set8(s.AST_ANGLE, angle);
  return asteroid;
}

// Runs one rocket until it goes off, and returns where, with the path it took.
function fly({ ship, laser, rockets, asteroids }) {
  const rocket = launchRocket(rockets, ship, laser);
  const path = [];
  for (let i = 0; i < 100 && !rocket.exploded; i++) {
    updateRockets(rockets, asteroids, createOre());
    path.push([rocket.x, rocket.y]);
  }
  assert.ok(rocket.exploded);
  return { x: rocket.x, y: rocket.y, path };
}

test('with nothing in the way it goes off at the mark, in every direction', () => {
  for (const x of [68, 100, 128, 160, 188]) {
    for (let y = 20; y <= 140; y += 12) {
      const end = fly(setUp(x, y));
      assert.deepEqual([end.x, end.y], [x, y]);
    }
  }
});

test('the path is straight', () => {
  const { path } = fly(setUp(208, 110));
  for (const [x, y] of path) assert.ok(Math.abs((y - 80) - ((x - 128) * 30) / 80) <= 1);
});

test('it takes the shorter way across an edge', () => {
  const across = fly(setUp(10, 80, { x: 240 }));
  assert.equal(across.x, 10);
  assert.ok(across.path.every(([x]) => x >= 240 || x <= 10));
  const down = fly(setUp(100, 10, { x: 100, y: 150 }));
  assert.equal(down.y, 10);
  assert.ok(down.path.every(([, y]) => y >= 150 || y <= 10));
});

test('it stops at the end of its range, about as far every way', () => {
  const straight = fly(setUp(255, 80, { x: 128 }));
  assert.equal(straight.x - 128, ROCKET_RANGE);
  const diagonal = fly(setUp(228, 159, { x: 128, y: 79 }));
  const distance = Math.hypot(diagonal.x - 128, diagonal.y - 79);
  assert.ok(distance > ROCKET_RANGE * 0.85 && distance <= ROCKET_RANGE * 1.1, `${distance}`);
});

test('it hits the near side of an asteroid lying before the mark', () => {
  const scene = setUp(208, 80);
  place(scene.asteroids, 180, 80);
  assert.equal(fly(scene).x, 180 - 14);
});

test('a small asteroid is not jumped over, whatever the rocket speed lands on', () => {
  assert.ok(ROCKET_SPEED > 1);
  for (let y = 66; y <= 94; y++) {
    const scene = setUp(240, 80);
    place(scene.asteroids, 180, y);
    assert.ok(fly(scene).x < 181, `asteroid at y ${y}`);
  }
});

test('it passes through where a quarter has gone', () => {
  const scene = setUp(208, 80, { y: 72 }); // across the top half
  place(scene.asteroids, 180, 80, { mask: 0x07 }); // the top left quarter is missing
  const end = fly(scene);
  assert.ok(end.x >= 179 && end.x <= 181, `${end.x}`); // the far side of the gap
});

test('quarters turn with the asteroid and are found across edges', () => {
  const asteroids = createAsteroids();
  const still = place(asteroids, 100, 80);
  const points = [[105, 75], [105, 85], [95, 85], [95, 75]];
  points.forEach(([x, y], position) => assert.equal(quarterAt(still, x, y), position));
  still.set8(s.AST_ANGLE, 8); // a quarter turn
  points.forEach(([x, y], position) => assert.equal(quarterAt(still, x, y), (position + 3) & 3));
  assert.equal(quarterAt(still, 100, 96), -1);
  assert.equal(quarterAt(still, 111, 91), -1); // the corner of the box
  const edge = place(asteroids, 2, 3);
  assert.ok(quarterAt(edge, 250, 155) >= 0);
});

test('no mark, no rocket, and only as many as the pool holds', () => {
  const unmarked = setUp(200, 80, { marked: false });
  assert.equal(launchRocket(unmarked.rockets, unmarked.ship, unmarked.laser), null);
  const { rockets, ship, laser } = setUp(200, 80);
  for (let i = 0; i < MAX_ROCKETS; i++) assert.ok(launchRocket(rockets, ship, laser));
  assert.equal(launchRocket(rockets, ship, laser), null);
});

test('moving the ship or the mark does not change the path, and the rocket is freed', () => {
  const scene = setUp(200, 80);
  const rocket = launchRocket(scene.rockets, scene.ship, scene.laser);
  updateRockets(scene.rockets, scene.asteroids, createOre());
  scene.ship.set16(s.SHIP_Y, 0);
  scene.laser.set8(s.LASER_Y, 10);
  for (let i = 0; i < 100 && !rocket.exploded; i++) updateRockets(scene.rockets, scene.asteroids, createOre());
  assert.deepEqual([rocket.x, rocket.y], [200, 80]);
  updateRockets(scene.rockets, scene.asteroids, createOre());
  assert.equal(scene.rockets.activeCount(), 0);
});

test('a mark on the ship goes off at once', () => {
  assert.equal(fly(setUp(128, 80)).path.length, 1);
});
