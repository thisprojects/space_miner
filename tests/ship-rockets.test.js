// Each ship's rocket (speed, range, blast size) and the munitions factory's notches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Fleet } from '../js/game/shiptype.js';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Ship } from '../js/game/ship.js';
import { Cargo, createOre, spawnOre } from '../js/game/ore.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import {
  createRockets, updateRockets, blastRockets, launchRocket,
} from '../js/game/rocket.js';
import { createExplosions, updateExplosions, explodeAt } from '../js/game/explosion.js';
import { inBlast, quartersWithin } from '../js/game/collision.js';
import { blastShip } from '../js/game/damage.js';
import { Laser } from '../js/game/laser.js';
import { Screen, YELLOW, attribute } from '../js/platform/screen.js';
import { drawTarget } from '../js/platform/render.js';
import {
  MUNITIONS_STEPS, BLAST_RADII, BLAST_WIDTH, BLAST_WIDTHS, BLAST_WIDTH_AT, BLAST_RINGS, EXPLOSION_RINGS,
  TARGET_RING,
} from '../js/game/tables.js';
import * as s from '../js/game/structs.js';
import {
  SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER, ROCKET_RANGE, ROCKET_SPEED, BUILD_FACTORY,
  HULL_MAX, BLAST_DAMAGE, ROCKET_SPEED_MAX, ROCKET_RANGE_MAX, BLAST_SIZE_MAX,
} from '../js/game/constants.js';

const SHIPS = [SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER];
function fleetOf(type, levels = 0) {
  const fleet = new Fleet();
  fleet.reset();
  fleet.own(type);
  fleet.fly(type);
  const at = levels * 3;
  fleet.setNotches(MUNITIONS_STEPS[at], MUNITIONS_STEPS[at + 1], MUNITIONS_STEPS[at + 2]);
  return fleet;
}
const figures = (fleet) => [fleet.rocketSpeed, fleet.rocketRange, fleet.blastSize];

test('each ship has its rocket, and the Scout\'s is the old one except its range', () => {
  assert.deepEqual(SHIPS.map((type) => figures(fleetOf(type))), [
    [4, 90, 1], [4, 90, 1], [3, 60, 0], [6, 127, 2],
  ]);
  assert.deepEqual([ROCKET_SPEED, ROCKET_RANGE], [4, 90]);
});

test('the munitions factory: a notch every third level, speed then range then blast size', () => {
  const at = (levels) => Array.from(MUNITIONS_STEPS.subarray(levels * 3, levels * 3 + 3));
  for (const levels of [0, 1, 2]) assert.deepEqual(at(levels), [0, 0, 0]);
  assert.deepEqual([3, 5].map(at), [[1, 0, 0], [1, 0, 0]]);
  assert.deepEqual([6, 8].map(at), [[2, 0, 0], [2, 0, 0]]);
  assert.deepEqual([9, 12, 15].map(at), [[2, 10, 0], [2, 20, 0], [2, 30, 0]]);
  assert.deepEqual(at(17), [2, 30, 0]);
  assert.deepEqual(at(18), [2, 30, 1]);
});

test('every figure is capped, and each ship ends where the table says', () => {
  assert.deepEqual(SHIPS.map((type) => figures(fleetOf(type, 18))), [
    [6, 120, 2], [6, 120, 2], [5, 90, 1], [7, 127, 3],
  ]);
  for (let levels = 0; levels <= 18; levels++) {
    for (const type of SHIPS) {
      const [speed, range, size] = figures(fleetOf(type, levels));
      assert.ok(speed <= ROCKET_SPEED_MAX && range <= ROCKET_RANGE_MAX && size <= BLAST_SIZE_MAX);
    }
  }
});

test('the Fighter\'s rocket is ahead of every other ship\'s at every notch', () => {
  for (let levels = 0; levels <= 18; levels++) {
    const fighter = figures(fleetOf(SHIP_FIGHTER, levels));
    for (const type of [SHIP_SCOUT, SHIP_HAULER, SHIP_TANK]) {
      const other = figures(fleetOf(type, levels));
      for (let i = 0; i < 3; i++) assert.ok(fighter[i] > other[i], `ship ${type}, ${levels} levels, figure ${i}`);
    }
  }
});

// Flies a rocket along a row with nothing in the way. Returns how far it went, and how many
// updates it took.
function fly(range, speed, distance = 127, rise = 0) {
  const rockets = createRockets();
  const rocket = rockets.allocate();
  rocket.aim(20, 40, 20 + distance, 40 + rise, range);
  let updates = 0;
  while (!rocket.exploded) {
    rocket.update(createAsteroids(), createOre(), speed);
    updates++;
  }
  return { x: rocket.x - 20, y: rocket.y - 40, updates };
}

test('a mark beyond the range is reached no further: straight and diagonal', () => {
  for (const range of [60, 90, 120, 127]) {
    assert.equal(fly(range, 4).x, range, `straight at ${range}`);
    const diagonal = fly(range, 4, 127, 60);
    assert.ok(diagonal.x <= range && diagonal.x >= range * 0.6, `diagonal at ${range}: ${diagonal.x}`);
  }
  assert.equal(fly(127, 4, 50).x, 50, 'a near mark is reached');
});

test('a rocket moves its ship\'s speed in pixels an update', () => {
  for (const speed of [3, 4, 6, 7]) {
    const rockets = createRockets();
    const rocket = rockets.allocate();
    rocket.aim(20, 40, 120, 40, 127);
    rocket.update(createAsteroids(), createOre(), speed);
    assert.equal(rocket.x, 20 + speed);
  }
});

test('launchRocket fires as far as the ship\'s range', () => {
  const ship = new Ship();
  ship.reset();
  const laser = new Laser();
  laser.set8(s.LASER_FLAGS, s.FLAG_LASER_MARKED | s.FLAG_LASER_ON);
  laser.set8(s.LASER_X, 255);
  laser.set8(s.LASER_Y, ship.y);
  const reach = (range) => {
    const rockets = createRockets();
    const rocket = launchRocket(rockets, ship, laser, range);
    return rocket.u8(s.ROCKET_FUEL) >> 1;
  };
  assert.deepEqual([60, 90, 127].map(reach), [60, 90, 127]);
});

test('blast sizes have radii 9, 12, 15 and 18, and size 1 is the old blast', () => {
  assert.deepEqual(Array.from(BLAST_RADII), [9, 12, 15, 18]);
  assert.deepEqual(Array.from(BLAST_WIDTHS.subarray(BLAST_WIDTH_AT[1], BLAST_WIDTH_AT[1] + 13)), Array.from(BLAST_WIDTH));
  for (let size = 0; size < 4; size++) {
    const radius = BLAST_RADII[size];
    const end = size < 3 ? BLAST_WIDTH_AT[size + 1] : BLAST_WIDTHS.length;
    assert.equal(end - BLAST_WIDTH_AT[size], radius + 1, `row ${size} has a width for every |dy|`);
    for (let dy = 0; dy <= radius; dy++) {
      const dx = BLAST_WIDTHS[BLAST_WIDTH_AT[size] + dy];
      assert.ok(Math.abs(Math.hypot(dx, dy) - radius) < 1.5, `size ${size}: ${dx},${dy}`);
    }
  }
});

test('a blast of each size reaches exactly its radius: quarters, ore and the ship', () => {
  for (let size = 0; size < 4; size++) {
    const radius = BLAST_RADII[size];
    assert.equal(inBlast(100, 80, 100 + radius, 80, size), true, `edge ${size}`);
    assert.equal(inBlast(100, 80, 100 + radius + 1, 80, size), false, `outside ${size}`);
    assert.equal(inBlast(100, 80, 100, 80 - radius, size), true);
    assert.equal(inBlast(100, 80, 100, 80 - radius - 1, size), false);
    // The ship, hurt at the edge and not outside it.
    for (const [offset, hurt] of [[radius, true], [radius + 1, false]]) {
      const ship = new Ship();
      ship.reset();
      const rockets = createRockets();
      rockets.allocate().aim(ship.x + offset, ship.y, ship.x + offset, ship.y);
      updateRockets(rockets, createAsteroids(), createOre());
      blastShip(ship, rockets, new Cargo(), size);
      assert.equal(ship.hull, hurt ? HULL_MAX - BLAST_DAMAGE : HULL_MAX, `ship, size ${size}, ${offset}`);
    }
    // Loose ore.
    const ore = createOre();
    const piece = spawnOre(ore, new Random(), 100 + radius, 80);
    const beyond = spawnOre(ore, new Random(), 100 + radius + 1, 80);
    const rockets = createRockets();
    rockets.allocate().aim(100, 80, 100, 80);
    updateRockets(rockets, createAsteroids(), createOre());
    blastRockets(rockets, createAsteroids(), ore, new Random(), null, size);
    assert.deepEqual([piece.active, beyond.active], [false, true], `ore, size ${size}`);
  }
});

test('a bigger blast breaks quarters a smaller one leaves', () => {
  const asteroid = spawnAsteroid(createAsteroids(), new Random(), 100, 80);
  asteroid.set8(s.AST_ANGLE, 0);
  assert.equal(quartersWithin(asteroid, 100, 80, 0), 0x0f, 'on the centre, even the smallest breaks all');
  const broken = (size, dx) => quartersWithin(asteroid, 100 + dx, 80, size);
  let strictly = false;
  for (let dx = 4; dx <= 34; dx++) {
    for (let size = 0; size < 3; size++) {
      assert.equal(broken(size, dx) & ~broken(size + 1, dx), 0, `size ${size + 1} breaks all that ${size} does at ${dx}`);
      if (broken(size + 1, dx) !== broken(size, dx)) strictly = true;
    }
  }
  assert.ok(strictly, 'some blast reaches a quarter the next size down does not');
  // The first distance at which nothing breaks grows with the size.
  const gone = (size) => { let dx = 4; while (broken(size, dx) !== 0) dx++; return dx; };
  const gones = [0, 1, 2, 3].map(gone);
  assert.ok(gones[0] < gones[1] && gones[1] < gones[2] && gones[2] < gones[3], String(gones));
});

test('an explosion shows its size and three rings, and the first four are the old ones', () => {
  assert.equal(BLAST_RINGS.length, 6 * 32);
  assert.deepEqual(Array.from(BLAST_RINGS.subarray(0, 128)), Array.from(EXPLOSION_RINGS));
  for (let size = 0; size < 4; size++) {
    const explosions = createExplosions();
    explodeAt(explosions, 100, 80);
    let shown = 0;
    while (explosions.activeCount() > 0) {
      shown++;
      updateExplosions(explosions, size + 3);
    }
    assert.equal(shown, size + 3, `size ${size}`);
  }
});

test('the target ring marks the blast of the flown ship: every second dot of its ring', () => {
  const laser = new Laser();
  laser.set8(s.LASER_FLAGS, s.FLAG_LASER_ON | s.FLAG_LASER_MARKED);
  laser.set8(s.LASER_X, 120);
  laser.set8(s.LASER_Y, 80);
  for (let size = 0; size < 4; size++) {
    const screen = new Screen();
    drawTarget(screen, laser, true, size);
    const radius = BLAST_RADII[size];
    const cell = (x, y) => screen.drawing.attributes[((y >> 3) << 5) | (x >> 3)];
    assert.equal(cell(120, 80 - radius), attribute(YELLOW), `ring ${size}`);
    const dot = (x, y) => (screen.drawing.bitmap[(y << 5) | (x >> 3)] >> (7 - (x & 7))) & 1;
    assert.equal(dot(120, 80 - radius), 1, `a dot at the top of ring ${size}`);
    assert.equal(dot(120 + radius, 80), 1, `and on the right`);
  }
  // Size 1 is the old target ring.
  const old = [];
  for (let i = 0; i < TARGET_RING.length; i += 2) old.push([TARGET_RING[i], TARGET_RING[i + 1]]);
  const ring = [];
  for (let i = 0; i < 8; i++) ring.push([BLAST_RINGS[3 * 32 + i * 4], BLAST_RINGS[3 * 32 + i * 4 + 1]]);
  assert.deepEqual(ring, old);
});

test('in a game: the notches come from the factory\'s levels, on launch, and survive a swap', () => {
  const game = new Game(new Random());
  game.stats.set16(s.STATS_REQUIRED, 5);
  game.fleet.own(SHIP_FIGHTER);
  assert.deepEqual(figures(game.fleet), [4, 90, 1]);
  for (let zone = 0; zone < 3; zone++) game.buildings.set8(s.BUILD_LEVELS + zone * 3 + BUILD_FACTORY, 3); // 9 levels
  game.launch();
  assert.deepEqual(figures(game.fleet), [6, 100, 1], 'Scout, 9 levels: speed 2, range 10');
  game.fleet.fly(SHIP_FIGHTER);
  game.launch();
  assert.deepEqual(figures(game.fleet), [7, 127, 2], 'Fighter');
  game.start();
  assert.deepEqual(figures(game.fleet), [4, 90, 1], 'a new game has no notches');
});

test('in a game: a Fighter\'s rocket flies faster and further than a Scout\'s', () => {
  const run = (type) => {
    const game = new Game(new Random());
    game.fleet.own(type);
    game.fleet.fly(type);
    game.asteroids.clear();
    game.state.set8(s.STATE_CURRENT, 1);
    game.laser.set8(s.LASER_FLAGS, s.FLAG_LASER_MARKED);
    game.laser.set8(s.LASER_X, (game.ship.x + 127) & 255);
    game.laser.set8(s.LASER_Y, game.ship.y);
    const input = { wasPressed: (a) => a === 16, isHeld: () => false, held: 0, pressed: 16 };
    game.ship.set16(s.SHIP_FUEL, 0xffff);
    game.play(input, false);
    const rocket = game.rockets.records.find((r) => r.active);
    const first = rocket.x;
    game.play({ wasPressed: () => false, isHeld: () => false, held: 0, pressed: 0 }, false);
    return rocket.x - first;
  };
  assert.deepEqual([SHIP_SCOUT, SHIP_FIGHTER].map(run), [4, 6]);
});
