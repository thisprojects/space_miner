import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aimAt, createEnemyRockets, launchEnemyRocket, updateEnemyRockets,
} from '../js/game/enemyrocket.js';
import { Ship } from '../js/game/ship.js';
import { Cargo, createOre, spawnOre } from '../js/game/ore.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import { SIN_TABLE } from '../js/game/tables.js';
import { Game } from '../js/game/game.js';
import { STATE_PLAYING } from '../js/game/state.js';
import * as keys from '../js/game/input.js';
import { Screen, RED, attribute } from '../js/platform/screen.js';
import { drawEnemyRocket } from '../js/platform/render.js';
import * as s from '../js/game/structs.js';
import {
  HULL_MAX, ENEMY_ROCKET_DAMAGE, ENEMY_ROCKET_LIFE, ENEMY_TURN_EVERY, MAX_ENEMY_ROCKETS,
  SHIP_MAX_SPEED,
} from '../js/game/constants.js';

const TURN = 32;

function setUp({ x = 128, y = 80 } = {}) {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_X, x << 8);
  ship.set16(s.SHIP_Y, y << 8);
  const cargo = new Cargo();
  cargo.add(1);
  return {
    ship, cargo, rockets: createEnemyRockets(), asteroids: createAsteroids(),
  };
}

// The shortest turn from `from` to `to`, in steps.
const apart = (from, to) => {
  const d = (to - from) & (TURN - 1);
  return d > TURN / 2 ? TURN - d : d;
};

test('aiming is exact along the axes and the diagonals', () => {
  assert.equal(aimAt(100, 80, 100, 20), 0);
  assert.equal(aimAt(100, 80, 160, 80), 8);
  assert.equal(aimAt(100, 80, 100, 140), 16);
  assert.equal(aimAt(100, 80, 40, 80), 24);
  assert.equal(aimAt(100, 80, 140, 40), 4);
  assert.equal(aimAt(100, 80, 140, 120), 12);
  assert.equal(aimAt(100, 80, 60, 120), 20);
  assert.equal(aimAt(100, 80, 60, 40), 28);
});

test('aiming is within one step of the true angle, for every distance and direction', () => {
  let worst = 0;
  for (let dx = -60; dx <= 60; dx++) {
    for (let dy = -60; dy <= 60; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) continue; // closer, the shifts lose bits
      const true32 = ((Math.atan2(dx, -dy) * TURN) / (2 * Math.PI) + TURN) % TURN;
      const got = aimAt(128, 80, 128 + dx, 80 + dy);
      const error = Math.min(Math.abs(got - true32), TURN - Math.abs(got - true32));
      worst = Math.max(worst, error);
      assert.ok(error <= 0.9, `${dx},${dy}: ${got} for ${true32}`);
    }
  }
  assert.ok(worst > 0.3); // the shifts really are an approximation
});

test('aiming takes the shorter way round the edges', () => {
  assert.equal(aimAt(250, 80, 10, 80), 8); // across the right edge: to the right
  assert.equal(aimAt(10, 80, 250, 80), 24);
  assert.equal(aimAt(100, 5, 100, 155), 0); // across the top: up
  assert.equal(aimAt(100, 155, 100, 5), 16);
});

test('aiming at the same place gives some angle and does not fail', () => {
  assert.ok(aimAt(50, 50, 50, 50) < TURN);
});

test('a rocket launches heading for the ship, below the ship\'s top speed', () => {
  const { ship, rockets } = setUp();
  for (let angle = 0; angle < TURN; angle++) {
    const rocket = rockets.allocate();
    rocket.head(angle);
    const dx = Math.abs(rocket.s16(s.ENEMY_ROCKET_DX));
    const dy = Math.abs(rocket.s16(s.ENEMY_ROCKET_DY));
    assert.ok(dx < SHIP_MAX_SPEED && dy < SHIP_MAX_SPEED, `angle ${angle}`);
    rockets.free(rocket);
  }
  const rocket = launchEnemyRocket(rockets, 128, 20, ship);
  assert.equal(rocket.angle, 16); // the ship is straight below
  assert.equal(rocket.u8(s.ENEMY_ROCKET_LEFT), ENEMY_ROCKET_LIFE);
  assert.equal(rocket.s16(s.ENEMY_ROCKET_DX), 0);
  assert.equal(rocket.s16(s.ENEMY_ROCKET_DY), 3 * SIN_TABLE[8]);
});

test('only two can fly at once', () => {
  const { ship, rockets } = setUp();
  for (let i = 0; i < MAX_ENEMY_ROCKETS; i++) assert.ok(launchEnemyRocket(rockets, 10, 10, ship));
  assert.equal(launchEnemyRocket(rockets, 10, 10, ship), null);
});

test('it turns one step at a time, and only every ENEMY_TURN_EVERY updates', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 200, y: 80 });
  ship.set8(s.SHIP_FLAGS, 0); // nothing to hit: only the steering is watched
  const rocket = launchEnemyRocket(rockets, 100, 80, { x: 200, y: 80 }); // aimed right, at 8
  rocket.head(0); // but flying up
  const angles = [];
  for (let i = 0; i < 4 * ENEMY_TURN_EVERY; i++) {
    updateEnemyRockets(rockets, ship, asteroids, cargo);
    angles.push(rocket.angle);
  }
  const turns = angles.filter((angle, i) => angle !== (i === 0 ? 0 : angles[i - 1])).length;
  assert.equal(turns, 4);
  assert.equal(apart(0, angles[angles.length - 1]), 4);
  for (let i = 1; i < angles.length; i++) assert.ok(apart(angles[i - 1], angles[i]) <= 1);
});

test('it turns the shorter way, across the top of the circle', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 140, y: 5 });
  ship.set8(s.SHIP_FLAGS, 0);
  const rocket = launchEnemyRocket(rockets, 128, 60, ship);
  rocket.head(30); // the ship is up and a little right (angle 1): the short way is through 31 and 0
  rocket.set8(s.ENEMY_ROCKET_WAIT, 1);
  updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.equal(rocket.angle, 31);
});

test('it can be outrun: a ship at full speed gets further away', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 128, y: 80 });
  const rocket = launchEnemyRocket(rockets, 128, 120, ship);
  let gap = 40;
  for (let i = 0; i < 20; i++) {
    ship.set16(s.SHIP_Y, ship.u16(s.SHIP_Y) - SHIP_MAX_SPEED); // two pixels up an update
    updateEnemyRockets(rockets, ship, asteroids, cargo);
    const now = ((rocket.y - ship.y) + 160) % 160;
    assert.ok(now >= gap - 1 || i < 3, `update ${i}: ${now} from ${gap}`);
    gap = now;
  }
  assert.equal(ship.hull, HULL_MAX);
});

test('a rocket that is not dodged reaches the ship, even from 67 degrees off', () => {
  for (const [x, y] of [[40, 20], [220, 20], [40, 140], [220, 140], [128, 130], [128, 30]]) {
    const { ship, rockets, asteroids, cargo } = setUp();
    const rocket = launchEnemyRocket(rockets, x, y, ship);
    rocket.head((rocket.angle + 6) & 31); // pointing 6 steps (67 degrees) off
    for (let i = 0; i < ENEMY_ROCKET_LIFE && ship.hull === HULL_MAX; i++) {
      updateEnemyRockets(rockets, ship, asteroids, cargo);
    }
    assert.equal(ship.hull, HULL_MAX - ENEMY_ROCKET_DAMAGE, `from ${x},${y}`);
  }
});

test('a hit damages the hull and costs one of each ore, shows a flash, then goes', () => {
  const { ship, rockets, asteroids, cargo } = setUp();
  const rocket = launchEnemyRocket(rockets, 128, 74, ship);
  updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(rocket.exploded);
  assert.equal(ship.hull, HULL_MAX - ENEMY_ROCKET_DAMAGE);
  assert.equal(cargo.digits(1), 0);
  updateEnemyRockets(rockets, ship, asteroids, cargo); // the flash lasts one update
  assert.equal(rockets.activeCount(), 0);
  assert.equal(ship.hull, HULL_MAX - ENEMY_ROCKET_DAMAGE); // and hurts once
});

test('a rocket breaks the asteroid quarter it strikes, and not the ship', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 128, y: 110 });
  const asteroid = spawnAsteroid(asteroids, new Random(), 128, 70);
  asteroid.set8(s.AST_ANGLE, 0);
  const whole = asteroid.mask;
  const rocket = launchEnemyRocket(rockets, 128, 40, ship);
  let updates = 0;
  while (!rocket.exploded && updates++ < 60) updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(rocket.exploded);
  assert.ok(!asteroid.active || asteroid.mask !== whole);
  assert.equal(ship.hull, HULL_MAX);
});

test('a tough asteroid stays whole when it is struck', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 128, y: 110 });
  const asteroid = spawnAsteroid(asteroids, new Random(), 128, 70);
  asteroid.set8(s.AST_FLAGS, asteroid.u8(s.AST_FLAGS) | s.FLAG_TOUGH);
  const whole = asteroid.mask;
  const rocket = launchEnemyRocket(rockets, 128, 40, ship);
  for (let i = 0; i < 60 && !rocket.exploded; i++) updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(rocket.exploded);
  assert.equal(asteroid.mask, whole);
});

test('it flies over ore and over other rockets', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 128, y: 110 });
  const ore = createOre();
  spawnOre(ore, new Random(), 128, 60);
  const first = launchEnemyRocket(rockets, 128, 40, ship);
  const second = launchEnemyRocket(rockets, 128, 40, ship);
  for (let i = 0; i < 20; i++) updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(first.active && second.active && !first.exploded);
  assert.equal(ore.activeCount(), 1);
});

test('it ends when its life runs out, with no flash', () => {
  const { ship, rockets, asteroids, cargo } = setUp();
  ship.set8(s.SHIP_FLAGS, 0); // a ship that is gone cannot be hit
  const rocket = launchEnemyRocket(rockets, 128, 20, ship);
  for (let i = 0; i < ENEMY_ROCKET_LIFE - 1; i++) updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(rocket.active);
  updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(!rocket.active);
  assert.equal(ship.hull, HULL_MAX);
});

test('a rocket wraps at the edges as everything does', () => {
  const { ship, rockets, asteroids, cargo } = setUp({ x: 10, y: 80 });
  const rocket = launchEnemyRocket(rockets, 250, 80, ship);
  assert.equal(rocket.angle, 8);
  for (let i = 0; i < 10 && !rocket.exploded; i++) updateEnemyRockets(rockets, ship, asteroids, cargo);
  assert.ok(rocket.exploded);
});

test('it is drawn as two dots, head and one behind, tinted red; a flash is a plus', () => {
  const { ship, rockets } = setUp({ x: 100, y: 120 });
  const rocket = launchEnemyRocket(rockets, 100, 60, ship); // heading down: the dot behind is above
  const screen = new Screen();
  drawEnemyRocket(screen, rocket);
  assert.equal(screen.drawing.dotCount, 2);
  assert.equal(screen.drawing.tintCount, 1);
  const lit = (picture, x, y) => (picture.drawing.bitmap[(y << 5) | (x >> 3)] & (0x80 >> (x & 7))) !== 0;
  assert.ok(lit(screen, 100, 60) && lit(screen, 100, 59));
  assert.equal(screen.drawing.attributes[((60 >> 3) << 5) | (100 >> 3)], attribute(RED));
  rocket.explode();
  const flash = new Screen();
  drawEnemyRocket(flash, rocket);
  assert.equal(flash.drawing.dotCount, 5);
});

test('in the game, a rocket on the ship hurts it, and a new level clears the sky of them', () => {
  const game = new Game(new Random());
  const press = new keys.Input();
  press.set8(keys.INPUT_HELD, keys.ACTION_FIRE);
  press.set8(keys.INPUT_PRESSED, keys.ACTION_FIRE);
  game.update(press);
  game.update(press);
  game.update(press);
  assert.equal(game.state.current, STATE_PLAYING);
  game.asteroids.clear();
  launchEnemyRocket(game.enemyRockets, game.ship.x, game.ship.y - 4, game.ship);
  game.update(new keys.Input());
  assert.ok(game.ship.hull < HULL_MAX);
  assert.ok(game.enemyRockets.activeCount() > 0); // the flash
  game.clearSpace();
  assert.equal(game.enemyRockets.activeCount(), 0);
});
