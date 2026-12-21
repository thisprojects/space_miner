import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTurrets, placeTurret, updateTurrets, blastTurrets, collideTurrets,
} from '../js/game/turret.js';
import { createEnemyRockets } from '../js/game/enemyrocket.js';
import { createRockets, updateRockets } from '../js/game/rocket.js';
import { createExplosions } from '../js/game/explosion.js';
import { createAsteroids } from '../js/game/asteroid.js';
import { createOre, Cargo } from '../js/game/ore.js';
import { Ship } from '../js/game/ship.js';
import { Random } from '../js/game/random.js';
import { Game } from '../js/game/game.js';
import { STATE_PLAYING } from '../js/game/state.js';
import { Input } from '../js/game/input.js';
import { Screen, RED, attribute } from '../js/platform/screen.js';
import { drawTurret } from '../js/platform/render.js';
import * as s from '../js/game/structs.js';
import { TURRET_SPRITE } from '../js/game/tables.js';
import {
  MAX_TURRETS, TURRET_HIT_POINTS, TURRET_RANGE, TURRET_INTERVAL, TURRET_JITTER, COLLISION_DAMAGE,
  HULL_MAX, LINE_PIXEL_LIMIT,
} from '../js/game/constants.js';

function setUp({ x = 100, y = 80 } = {}) {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_X, x << 8);
  ship.set16(s.SHIP_Y, y << 8);
  const random = new Random();
  random.seed(7);
  return {
    ship, random, turrets: createTurrets(), shots: createEnemyRockets(), explosions: createExplosions(),
  };
}

// The updates on which a turret fired, over `updates`, freeing each rocket as it goes.
function shotsOver({ ship, random, turrets, shots }, updates) {
  const at = [];
  for (let n = 1; n <= updates; n++) {
    updateTurrets(turrets, ship, shots, random);
    if (shots.activeCount()) at.push(n);
    shots.clear();
  }
  return at;
}

// A player's rocket that has just gone off at x, y.
function gone(x, y) {
  const rockets = createRockets();
  const rocket = rockets.allocate();
  rocket.set8(s.ROCKET_X, x);
  rocket.set8(s.ROCKET_Y, y);
  rocket.explode();
  return rockets;
}

test('a turret fires at a ship in range, never faster than its interval, with some jitter', () => {
  const world = setUp();
  placeTurret(world.turrets, 38, 80);
  const at = shotsOver(world, 2000);
  assert.equal(at[0], TURRET_INTERVAL + 1, 'no shot on arrival');
  const gaps = at.slice(1).map((n, i) => n - at[i]);
  assert.ok(gaps.every((gap) => gap > TURRET_INTERVAL && gap <= TURRET_INTERVAL + TURRET_JITTER + 1), `${gaps}`);
  assert.ok(new Set(gaps).size > 1, 'they differ');
});

test('out of range it holds fire, and fires at once when the ship comes in', () => {
  const world = setUp({ x: 38 + TURRET_RANGE + 1 });
  placeTurret(world.turrets, 38, 80);
  assert.deepEqual(shotsOver(world, 300), []);
  world.ship.set16(s.SHIP_X, (38 + TURRET_RANGE) << 8);
  assert.deepEqual(shotsOver(world, 1), [1]);
});

test('range goes the shorter way round the edges', () => {
  const world = setUp({ x: 250 });
  placeTurret(world.turrets, 22, 80);
  assert.equal(shotsOver(world, TURRET_INTERVAL + 1).length, 1);
});

test('no shot at a lost ship, and with both rockets in flight it waits', () => {
  const world = setUp();
  const turret = placeTurret(world.turrets, 38, 80);
  world.ship.set8(s.SHIP_FLAGS, 0);
  assert.deepEqual(shotsOver(world, 300), []);
  world.ship.set8(s.SHIP_FLAGS, 1);
  turret.set8(s.TURRET_TIMER, 0);
  world.shots.allocate();
  world.shots.allocate();
  updateTurrets(world.turrets, world.ship, world.shots, world.random);
  assert.equal(turret.u8(s.TURRET_TIMER), 0, 'still waiting');
});

test('the barrel points to the quarter the ship is in', () => {
  for (const [x, y, quarter] of [[130, 60, 0], [130, 100, 1], [70, 100, 2], [70, 60, 3]]) {
    const world = setUp({ x, y });
    const turret = placeTurret(world.turrets, 102, 80);
    updateTurrets(world.turrets, world.ship, world.shots, world.random);
    assert.equal(turret.barrel, quarter, `${x}, ${y}`);
  }
});

test('there are two turrets at most', () => {
  const turrets = createTurrets();
  assert.equal(MAX_TURRETS, 2);
  assert.ok(placeTurret(turrets, 10, 10) && placeTurret(turrets, 200, 100));
  assert.equal(placeTurret(turrets, 90, 90), null);
});

test('its hit points of rockets destroy it, in a ring; a miss does nothing', () => {
  const { turrets, explosions } = setUp();
  const turret = placeTurret(turrets, 102, 80);
  blastTurrets(turrets, gone(142, 80), explosions);
  assert.equal(turret.hits, TURRET_HIT_POINTS);
  for (let hit = 1; hit < TURRET_HIT_POINTS; hit++) blastTurrets(turrets, gone(110, 80), explosions); // in the blast
  assert.ok(turret.active);
  assert.equal(explosions.activeCount(), 0);
  blastTurrets(turrets, gone(108, 86), explosions); // on its corner
  assert.ok(!turret.active);
  assert.equal(explosions.activeCount(), 1);
});

test('a player\'s rocket goes off on a turret in its way', () => {
  const { turrets } = setUp();
  placeTurret(turrets, 102, 80);
  const rockets = createRockets();
  const rocket = rockets.allocate();
  rocket.aim(60, 80, 140, 80);
  for (let i = 0; i < 20 && !rocket.exploded; i++) updateRockets(rockets, createAsteroids(), createOre(), 4, turrets);
  assert.ok(rocket.exploded);
  assert.equal(rocket.x, 96);
});

test('flying into one hurts once, as a collision, and leaves it whole', () => {
  const { ship, turrets } = setUp();
  const turret = placeTurret(turrets, 110, 80);
  const cargo = new Cargo();
  cargo.add(1);
  assert.ok(collideTurrets(ship, turrets, cargo));
  assert.ok(!collideTurrets(ship, turrets, cargo), 'safe for a while');
  assert.equal(ship.hull, HULL_MAX - COLLISION_DAMAGE);
  assert.equal(turret.hits, TURRET_HIT_POINTS);
});

test('in the game a turret fires, is destroyed by the ship\'s rockets, and goes with a relaunch', () => {
  const random = new Random();
  random.seed(3);
  const game = new Game(random);
  game.state.change(STATE_PLAYING);
  game.asteroids.clear();
  game.ship.set16(s.SHIP_X, 100 << 8);
  game.ship.set16(s.SHIP_Y, 80 << 8);
  const turret = placeTurret(game.turrets, 38, 80);
  const input = new Input();
  turret.set8(s.TURRET_TIMER, 0);
  game.update(input);
  assert.equal(game.enemyRockets.activeCount(), 1);
  for (let i = 0; i < TURRET_HIT_POINTS; i++) {
    game.rockets.allocate().aim(80, 80, 40, 80);
    for (let n = 0; n < 15; n++) {
      game.asteroids.clear(); // no wave in the way
      game.update(input);
    }
  }
  assert.equal(game.turrets.activeCount(), 0);
  placeTurret(game.turrets, 38, 80);
  game.clearSpace();
  assert.equal(game.turrets.activeCount(), 0);
});

test('a turret draws red, inside the line budget, and is erased', () => {
  const screen = new Screen();
  const turrets = createTurrets();
  drawTurret(screen, placeTurret(turrets, 102, 80));
  assert.ok(screen.linePixels > 0 && screen.linePixels < LINE_PIXEL_LIMIT / 10, `${screen.linePixels}`);
  assert.ok(screen.drawing.attributes.includes(attribute(RED)));
  screen.erase();
  assert.ok(screen.drawing.bitmap.every((byte) => byte === 0));
});

test('a turret is moved onto the grid, clear of the edges', () => {
  for (const [x, y, column, row] of [
    [102, 80, 102, 80], [96, 80, 102, 80], [103, 80, 102, 80], [0, 0, 6, 6], [255, 159, 246, 153], [247, 154, 246, 153],
  ]) {
    const turret = placeTurret(createTurrets(), x, y);
    assert.deepEqual([turret.x, turret.y], [column, row], `${x}, ${y}`);
  }
});

test('the Spectrum\'s bitmap is the diamond the browser draws with lines', () => {
  const screen = new Screen();
  const turret = placeTurret(createTurrets(), 102, 80);
  drawTurret(screen, turret);
  for (let row = 0; row < 13; row++) {
    const offset = ((80 - 6 + row) << 5) | ((102 - 6) >> 3);
    const bytes = [screen.drawing.bitmap[offset], screen.drawing.bitmap[offset + 1]];
    assert.deepEqual(bytes, [TURRET_SPRITE[row * 2], TURRET_SPRITE[row * 2 + 1]], `row ${row}`);
  }
});
