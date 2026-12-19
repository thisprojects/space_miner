// The four ships as data: figures, outlines, and swapping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../js/game/ship.js';
import { Fleet } from '../js/game/shiptype.js';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { createOre, spawnOre, collectOre, Cargo } from '../js/game/ore.js';
import { shiftDown } from '../js/game/motion.js';
import {
  SIN_TABLE, SHIP_SHAPE, SHIP_SHAPE_VERTICES, SHIP_OUTLINES, SHIP_TYPE_TABLE,
} from '../js/game/tables.js';
import {
  SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER, SHIP_TYPES, SHIP_TYPE_SIZE, SHIP_OUTLINE_SIZE,
  SHIP_RADIUS, SHIP_THRUST_SHIFT, ANGLE_STEPS, FUEL_MAX,
} from '../js/game/constants.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';

const holding = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  return input;
};
const fleetOf = (type) => {
  const fleet = new Fleet();
  fleet.reset();
  fleet.own(type);
  fleet.fly(type);
  return fleet;
};

test('the Scout is today\'s ship exactly: thrust and outline', () => {
  const fleet = fleetOf(SHIP_SCOUT);
  for (let angle = 0; angle < ANGLE_STEPS; angle++) {
    assert.equal(fleet.thrust(angle), shiftDown(SIN_TABLE[angle], SHIP_THRUST_SHIFT), `angle ${angle}`);
  }
  assert.deepEqual([...SHIP_SHAPE], [...SHIP_OUTLINES.subarray(0, SHIP_OUTLINE_SIZE)]);
  assert.deepEqual([fleet.turn, fleet.burn, fleet.reach], [4, 2, 7]);
});

test('each ship has its figures', () => {
  const figures = [SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map((type) => {
    const fleet = fleetOf(type);
    return [fleet.ship, fleet.turn, fleet.burn, fleet.reach];
  });
  assert.deepEqual(figures, [[0, 4, 2, 7], [1, 3, 1, 16], [2, 2, 3, 7], [3, 6, 4, 7]]);
  assert.equal(SHIP_TYPE_TABLE.length, SHIP_TYPES * SHIP_TYPE_SIZE);
});

test('thrust is the Scout\'s times 1, 3/4, 5/16 and 1 1/2', () => {
  const scout = fleetOf(SHIP_SCOUT);
  const factor = [1, 0.75, 0.3125, 1.5];
  for (let type = 0; type < SHIP_TYPES; type++) {
    const fleet = fleetOf(type);
    for (let angle = 0; angle < ANGLE_STEPS; angle++) {
      const exact = (SIN_TABLE[angle] * factor[type]) / 4;
      assert.ok(Math.abs(fleet.thrust(angle) - exact) < 1, `type ${type} angle ${angle}`);
      assert.ok(fleet.thrust(angle) * scout.thrust(angle) >= 0, 'the same direction as the Scout');
    }
  }
});

// The angle after `updates` updates of holding LEFT.
function turned(type, updates) {
  const ship = new Ship();
  ship.reset();
  const fleet = fleetOf(type);
  for (let i = 0; i < updates; i++) ship.update(holding(keys.ACTION_LEFT), false, fleet);
  return (32 - ship.angle) & 31;
}

test('turning: 4, 3, 2 and 6 quarter steps an update', () => {
  assert.deepEqual([SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map((t) => turned(t, 8)),
    [8, 6, 4, 12]);
  assert.equal(turned(SHIP_HAULER, 1), 0, 'a quarter step is not yet a step');
  assert.equal(turned(SHIP_HAULER, 2), 1);
});

test('both turn keys together turn no ship', () => {
  const ship = new Ship();
  ship.reset();
  const both = holding(keys.ACTION_LEFT | keys.ACTION_RIGHT);
  for (let i = 0; i < 5; i++) ship.update(both, false, fleetOf(SHIP_FIGHTER));
  assert.equal(ship.angle, 0);
});

test('fuel: 1, 1/2, 1 and 2 units an update of thrust', () => {
  const used = (type) => {
    const ship = new Ship();
    ship.reset();
    const fleet = fleetOf(type);
    for (let i = 0; i < 8; i++) ship.update(holding(keys.ACTION_UP), false, fleet);
    return FUEL_MAX - ship.fuel;
  };
  assert.deepEqual([SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map(used), [8, 4, 12, 16]);
});

test('fuel is not burned when not thrusting, and never goes below 0', () => {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_FUEL, 1);
  ship.update(holding(keys.ACTION_UP), false, fleetOf(SHIP_FIGHTER));
  assert.equal(ship.fuel, 0);
  ship.reset();
  ship.update(holding(0), false, fleetOf(SHIP_FIGHTER));
  assert.equal(ship.fuel, FUEL_MAX);
});

test('ore reach: the Hauler picks up what the others cannot', () => {
  const picks = (type) => {
    const pool = createOre();
    const ship = new Ship();
    ship.reset();
    spawnOre(pool, new Random(), ship.x + 12, ship.y);
    const cargo = new Cargo();
    collectOre(pool, ship, cargo, fleetOf(type).reach);
    return cargo.total !== undefined ? cargo.total : pool.records.filter((r) => !r.active).length;
  };
  assert.ok(picks(SHIP_HAULER) > picks(SHIP_SCOUT));
  assert.equal(picks(SHIP_FIGHTER), picks(SHIP_SCOUT));
});

test('every outline is 9 points (8 and the nose again) within SHIP_RADIUS at every angle', () => {
  for (let at = 0; at < SHIP_TYPES * SHIP_OUTLINE_SIZE; at += 2) {
    const x = SHIP_OUTLINES[at];
    const y = SHIP_OUTLINES[at + 1];
    assert.ok(Math.abs(x) <= SHIP_RADIUS && Math.abs(y) <= SHIP_RADIUS, `point ${at / 2}: ${x}, ${y}`);
  }
  for (let type = 0; type < SHIP_TYPES; type++) {
    const first = type * SHIP_OUTLINE_SIZE;
    for (let angle = 0; angle < ANGLE_STEPS; angle++) {
      const at = first + angle * 18;
      assert.deepEqual([...SHIP_OUTLINES.subarray(at, at + 2)], [...SHIP_OUTLINES.subarray(at + 16, at + 18)],
        'closed: the last point is the nose');
    }
  }
});

test('the outlines differ, and loading one puts it where drawing reads it', () => {
  const fleet = fleetOf(SHIP_SCOUT);
  const outlines = [SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map((type) => {
    fleet.own(type);
    fleet.fly(type);
    return [...SHIP_SHAPE.subarray(0, 18)].join();
  });
  assert.equal(new Set(outlines).size, 4);
});

test('swapping needs an owned ship and changes no fuel, hull, cargo or credits', () => {
  const game = new Game(new Random());
  game.update(keysFire());
  const { fleet, ship, stats, cargo } = game;
  assert.equal(fleet.owns(SHIP_SCOUT), true);
  assert.equal(fleet.fly(SHIP_HAULER), false, 'not owned');
  assert.equal(fleet.ship, SHIP_SCOUT);
  ship.set8(s.SHIP_HULL, 40);
  ship.set16(s.SHIP_FUEL, 123);
  stats.credits = 0x000777;
  cargo.set16(s.CARGO_COUNTS, 5);
  const before = [ship.hull, ship.fuel, stats.credits, cargo.u16(s.CARGO_COUNTS)];
  fleet.own(SHIP_HAULER);
  assert.equal(fleet.fly(SHIP_HAULER), true);
  assert.equal(fleet.ship, SHIP_HAULER);
  assert.deepEqual([ship.hull, ship.fuel, stats.credits, cargo.u16(s.CARGO_COUNTS)], before);
  assert.equal(fleet.fly(SHIP_TYPES), false, 'no such ship');
});

test('a new game owns the Scout alone and flies it, with its outline', () => {
  const game = new Game(new Random());
  game.fleet.own(SHIP_TANK);
  game.fleet.fly(SHIP_TANK);
  game.start();
  assert.equal(game.fleet.u8(s.FLEET_OWNED), 1);
  assert.equal(game.fleet.ship, SHIP_SCOUT);
  assert.deepEqual([...SHIP_SHAPE], [...SHIP_OUTLINES.subarray(0, SHIP_OUTLINE_SIZE)]);
});

test('the game flies the ship of the fleet', () => {
  const run = (type) => {
    const game = new Game(new Random());
    game.update(keysFire());
    game.update(keysFire());
    game.update(keysFire()); // the zone's screen
    game.fleet.own(type);
    game.fleet.fly(type);
    for (let i = 0; i < 8; i++) game.update(holding(keys.ACTION_UP));
    return FUEL_MAX - game.ship.fuel;
  };
  assert.deepEqual([run(SHIP_SCOUT), run(SHIP_HAULER)], [8, 4]);
});

function keysFire() {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, keys.ACTION_FIRE);
  input.set8(keys.INPUT_PRESSED, keys.ACTION_FIRE);
  return input;
}

// The agreed shapes (intent/ship/remodel.md), nose up: the Tank has 6 points and repeats its last.
const SHAPES = [
  [[0, -9], [8, 5], [3, 3], [2, 8], [0, 6], [-2, 8], [-3, 3], [-8, 5]],
  [[0, -9], [4, -4], [9, 3], [4, 9], [0, 7], [-4, 9], [-9, 3], [-4, -4]],
  [[-4, -7], [4, -7], [9, 3], [5, 8], [-5, 8], [-9, 3], [-9, 3], [-9, 3]],
  [[0, -9], [2, -4], [8, 6], [5, 9], [0, 7], [-5, 9], [-8, 6], [-2, -4]],
];

test('each ship is drawn as its agreed outline, closed, at angle 0', () => {
  for (let type = 0; type < SHIP_TYPES; type++) {
    const at = type * SHIP_OUTLINE_SIZE;
    const points = [...SHAPES[type], SHAPES[type][0]].flat();
    assert.deepEqual([...SHIP_OUTLINES.subarray(at, at + points.length)], points, `type ${type}`);
  }
});

test('each ship\'s hit vertices are real points of its outline, the Tank\'s not its plough', () => {
  for (let type = 0; type < SHIP_TYPES; type++) {
    const fleet = fleetOf(type);
    const hull = [0, 1, 2, 3].map((i) => fleet.u8(s.FLEET_HULL + i));
    assert.ok(hull.every((vertex) => vertex < SHIP_SHAPE_VERTICES - 1), `type ${type}`);
    if (type === SHIP_TANK) assert.ok(!hull.includes(0) && !hull.includes(1), 'the plough does not hurt');
    else assert.ok(hull.includes(0), 'the nose hurts');
  }
});
