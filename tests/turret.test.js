import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTurrets, placeTurret, updateTurrets, blastTurrets, collideTurrets, turretColumn, turretRow,
} from '../js/game/turret.js';
import { createEnemyRockets } from '../js/game/enemyrocket.js';
import { createRockets, updateRockets } from '../js/game/rocket.js';
import { createExplosions } from '../js/game/explosion.js';
import { createAsteroids } from '../js/game/asteroid.js';
import { createOre, Cargo } from '../js/game/ore.js';
import { Ship } from '../js/game/ship.js';
import { Random } from '../js/game/random.js';
import { Game } from '../js/game/game.js';
import { STATE_PLAYING, STATE_MENU, STATE_BUILD } from '../js/game/state.js';
import { Input, ACTION_FIRE, INPUT_PRESSED } from '../js/game/input.js';
import { Screen, RED, attribute, ROW_BYTES } from '../js/platform/screen.js';
import { drawTurret, drawMothership } from '../js/platform/render.js';
import { drawText } from '../js/platform/text.js';
import { TURRET_LINES, TEXT_WIDTH } from '../js/platform/zonescreen.js';
import { spawnWave } from '../js/game/waves.js';
import { levelComplete } from '../js/game/level.js';
import { MENU_BUILD } from '../js/game/menu.js';
import { Password, encodePassword, decodePassword } from '../js/game/password.js';
import * as s from '../js/game/structs.js';
import { TURRET_SPRITE, TURRET_ARMOUR_SPRITE, ZONE_TABLE, ZONE_TURRET_PLACES } from '../js/game/tables.js';
import {
  MAX_TURRETS, TURRET_HIT_POINTS, TURRET_RANGE, TURRET_INTERVAL, TURRET_JITTER, COLLISION_DAMAGE,
  HULL_MAX, LINE_PIXEL_LIMIT, TURRET_ARRIVAL, TURRET_LEVEL, TURRET_LEVEL_LATE, ZONES, TURRET_ARMOURED_ZONE, TURRET_PIERCE, SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER,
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

// A game in zone `zone` whose level there is `level` (decimal digits), just begun.
function begunAt(zone, level) {
  const game = new Game(new Random());
  game.zone.set8(s.ZONE_LEVEL + zone, level);
  game.buildings.set8(s.BUILD_ZONE, zone);
  game.begin();
  return game;
}

// Updates with nothing else in the sky.
function run(game, updates) {
  for (let i = 0; i < updates; i++) {
    game.asteroids.clear();
    game.enemyRockets.clear();
    game.update(new Input());
  }
}

test('turrets come from level 3 (the very first level in the last three zones), after 10 seconds, with the zone\'s figures at places of its own', () => {
  for (let zone = 0; zone < ZONES; zone++) {
    const first = zone >= TURRET_ARMOURED_ZONE ? TURRET_LEVEL_LATE : TURRET_LEVEL;
    if (first > 1) {
      const early = begunAt(zone, first - 1);
      run(early, TURRET_ARRIVAL + 1);
      assert.equal(early.turrets.activeCount(), 0, `zone ${zone} one level before`);
    }
    const game = begunAt(zone, first);
    run(game, TURRET_ARRIVAL - 1);
    assert.equal(game.turrets.activeCount(), 0, 'not yet');
    run(game, 1);
    const [count, hits, range, every] = ZONE_TABLE.subarray(zone * s.ZONE_FIGURES + 7, (zone + 1) * s.ZONE_FIGURES);
    assert.equal(game.turrets.activeCount(), count, `zone ${zone}`);
    const places = new Set();
    for (const turret of game.turrets.records.filter((one) => one.active)) {
      assert.deepEqual([turret.hits, turret.u8(s.TURRET_SIGHT), turret.u8(s.TURRET_PERIOD)], [hits, range, every]);
      places.add(`${turret.x},${turret.y}`);
    }
    assert.equal(places.size, count, 'at different places');
  }
});

test('every place a turret may arrive at is on the grid and at least 64 pixels from where the ship launches', () => {
  for (let at = 0; at < ZONE_TURRET_PLACES.length; at += 2) {
    const [x, y] = ZONE_TURRET_PLACES.subarray(at, at + 2);
    assert.deepEqual([turretColumn(x), turretRow(y)], [x, y]);
    assert.ok(Math.max(Math.abs(x - 128), Math.abs(y - 80)) >= 64 || Math.abs(x - 128) >= 64, `${x}, ${y}`);
  }
});

test('a destroyed turret stays gone until the next level, through a launch', () => {
  const game = begunAt(3, 0x05); // two turrets, armoured
  game.fleet.load(SHIP_FIGHTER);
  run(game, TURRET_ARRIVAL);
  const [first] = game.turrets.records.filter((one) => one.active);
  first.set8(s.TURRET_HITS, 1);
  game.rockets.allocate().aim(first.x + 30, first.y, first.x, first.y);
  run(game, 15);
  assert.equal(game.stats.u8(s.STATS_TURRETS), 1);
  game.launch();
  assert.equal(game.turrets.activeCount(), 0);
  run(game, TURRET_ARRIVAL);
  assert.equal(game.turrets.activeCount(), 1, 'only the one left');
  for (let type = 0; type < 4; type++) game.stats.set16(s.STATS_DELIVERED + type * 2, game.stats.u16(s.STATS_REQUIRED + type * 2));
  const level = game.stats.u8(s.STATS_LEVEL);
  game.launch();
  assert.deepEqual([game.stats.u8(s.STATS_LEVEL), game.stats.u8(s.STATS_TURRETS)], [level, 1], 'not finished yet');
  game.stats.set8(s.STATS_TURRETS, 0);
  game.launch();
  assert.equal(game.stats.u8(s.STATS_TURRETS), 2, 'a new level has them all again');
});

const fillOrders = (game) => {
  for (let type = 0; type < 4; type++) game.stats.set16(s.STATS_DELIVERED + type * 2, game.stats.u16(s.STATS_REQUIRED + type * 2));
};

test('a level with turrets left is not finished in DELTA, EPSILON and ZETA, and is in the zones before them', () => {
  for (let zone = 0; zone < 6; zone++) {
    const game = begunAt(zone, 0x05);
    fillOrders(game);
    assert.equal(levelComplete(game.stats), zone < 3, `zone ${zone}`);
    game.stats.set8(s.STATS_TURRETS, 0);
    assert.ok(levelComplete(game.stats));
  }
});

test('BUILD is locked in those zones until a level with turrets is delivered there', () => {
  const game = begunAt(4, 0x05);
  const pickBuild = () => {
    game.state.set8(s.STATE_CURRENT, STATE_MENU);
    game.state.set8(s.STATE_CURSOR, MENU_BUILD);
    const input = new Input();
    input.set8(INPUT_PRESSED, ACTION_FIRE);
    game.mothership(input);
    return game.state.current === STATE_BUILD;
  };
  assert.equal(pickBuild(), false);
  fillOrders(game);
  game.dock();
  assert.equal(pickBuild(), false, 'the turrets are still there');
  game.stats.set8(s.STATS_TURRETS, 0);
  game.dock();
  assert.equal(pickBuild(), true);
  assert.equal(game.buildings.locked(3), true, 'only in its own zone');
  assert.equal(game.buildings.locked(2), false);
  game.openMap(true, 0);
  game.pickZone();
  assert.equal(game.buildings.locked(4), false, 'it stays open');
});

test('a password with a building in such a zone leaves it unlocked, and no other', () => {
  const game = begunAt(5, 0x01); // ZETA, which GAMMA opens
  game.buildings.set8(s.BUILD_OPEN, 0x3f);
  for (const z of [0, 1, 2]) for (let b = 0; b < 3; b++) game.buildings.set8(s.BUILD_LEVELS + z * 3 + b, 3);
  game.buildings.set8(s.BUILD_LEVELS + 5 * 3 + 1, 1);
  const text = new Password();
  encodePassword(text, game.buildings, game.fleet, 0);
  const other = new Game(new Random());
  other.start();
  assert.ok(decodePassword(text, other.buildings, other.fleet, other.stats));
  assert.deepEqual([3, 4, 5].map((z) => other.buildings.locked(z)), [true, true, false]);
});

test('a wave is at most 2 asteroids while a zone with two turrets has any left', () => {
  const game = begunAt(3, 0x05);
  game.stats.set8(s.STATS_DIFFICULTY, 8);
  const wave = () => {
    game.asteroids.clear();
    spawnWave(game.asteroids, game.random, game.ship, game.stats, null, game.zone);
    return game.asteroids.activeCount();
  };
  assert.equal(wave(), 2);
  game.stats.set8(s.STATS_TURRETS, 0);
  assert.equal(wave(), 3);
});

test('the mothership says how many turrets are left and that BUILD is locked; a zone screen says its turrets', () => {
  const game = begunAt(3, 0x05);
  fillOrders(game);
  const menu = (beaten) => {
    const screen = new Screen();
    game.buildings.set8(s.BUILD_BEATEN, beaten);
    drawMothership(screen, game.stats, 0, false, game.buildings);
    return screen.drawing.bitmap.join();
  };
  const locked = menu(0);
  assert.notEqual(menu(0x08), locked);
  const want = new Screen();
  drawText(want, 9, 4, 'TURRETS LEFT');
  const got = new Screen();
  drawMothership(got, game.stats, 0, false, game.buildings);
  for (let y = 32; y < 40; y++) for (let x = 9; x < 21; x++) assert.equal(got.drawing.bitmap[y * ROW_BYTES + x], want.drawing.bitmap[y * ROW_BYTES + x]);
  assert.ok(TURRET_LINES.every((line) => line.length <= TEXT_WIDTH));
});

test('travelling to another zone starts a level there; picking the same zone keeps the one in hand', () => {
  const game = begunAt(0, 0x02);
  game.zone.set8(s.ZONE_LEVEL + 1, 0x07);
  game.stats.set16(s.STATS_DELIVERED, 0x0001);
  const travel = (zone) => {
    game.openMap(true, zone);
    game.pickZone();
  };
  travel(0);
  assert.equal(game.stats.u16(s.STATS_DELIVERED), 0x0001, 'the same zone');
  travel(1);
  assert.deepEqual([game.stats.u8(s.STATS_LEVEL), game.zone.life, game.stats.u16(s.STATS_DELIVERED), game.stats.u8(s.STATS_TURRETS)],
    [0x07, 200, 0, 1], 'BETA, at its level 7');
});

// A rocket gone off on the turret, with a blast of the given size.
function struck(turrets, turret, size, tough) {
  const rockets = createRockets();
  const rocket = rockets.allocate();
  rocket.aim(turret.x, turret.y, turret.x + 40, turret.y);
  rocket.explode();
  return blastTurrets(turrets, rockets, createExplosions(), size, tough);
}

test('the turrets of the last three zones are armoured: only the Fighter\'s blast, or a full factory\'s, hurts them', () => {
  for (let number = 0; number < ZONES; number++) {
    const game = begunAt(number, 0x05);
    run(game, TURRET_ARRIVAL);
    for (const turret of game.turrets.records.filter((one) => one.active)) {
      assert.equal(turret.armoured, number >= TURRET_ARMOURED_ZONE, `zone ${number}`);
    }
  }
  const game = begunAt(3, 0x05);
  run(game, TURRET_ARRIVAL);
  const turret = game.turrets.records.find((one) => one.active);
  const { hits } = turret;
  for (const size of [0, 1]) {
    assert.equal(struck(game.turrets, turret, size, game.tough), 0);
    assert.equal(turret.hits, hits, `size ${size} does nothing`);
    assert.equal(game.tough.u8(s.TOUGH_PLINK), 1, 'and only sounds');
    game.tough.set8(s.TOUGH_PLINK, 0);
  }
  struck(game.turrets, turret, TURRET_PIERCE, game.tough);
  assert.equal(turret.hits, hits - 1);
  assert.equal(game.tough.u8(s.TOUGH_PLINK), 0);
  // The ships: only the Fighter's own rocket has a blast that size.
  const sizes = [SHIP_SCOUT, SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map((ship) => {
    game.fleet.load(ship);
    return game.fleet.blastSize >= TURRET_PIERCE;
  });
  assert.deepEqual(sizes, [false, false, false, true]);
});

test('an armoured turret\'s bitmap is what the browser draws, and differs from a plain one', () => {
  const screen = new Screen();
  const turret = placeTurret(createTurrets(), 102, 80);
  turret.set8(s.TURRET_FLAGS, turret.u8(s.TURRET_FLAGS) | s.TURRET_ARMOURED);
  drawTurret(screen, turret);
  for (let row = 0; row < 13; row++) {
    const offset = ((80 - 6 + row) << 5) | ((102 - 6) >> 3);
    const bytes = [screen.drawing.bitmap[offset], screen.drawing.bitmap[offset + 1]];
    assert.deepEqual(bytes, [TURRET_ARMOUR_SPRITE[row * 2], TURRET_ARMOUR_SPRITE[row * 2 + 1]], `row ${row}`);
  }
  assert.notDeepEqual([...TURRET_ARMOUR_SPRITE], [...TURRET_SPRITE]);
});
