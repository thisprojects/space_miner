// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { NAMES, parts } from './game-records.js';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords, layout } from '../../tools/fuse/records.js';
import {
  State, STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY,
  STATE_BUILD, STATE_MAP, STATE_COUNT,
} from '../../js/game/state.js';
import { Game } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import {
  Input, ACTION_FIRE, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_LASER, ACTION_MOTHERSHIP, INPUT_HELD, INPUT_PRESSED,
} from '../../js/game/input.js';
import * as s from '../../js/game/structs.js';
import { TITLE_NEW, TITLE_PASSWORD, TITLE_ENTRY } from '../../js/game/game.js';
import { encodePassword } from '../../js/game/password.js';
import { MENU_SHIPS, MENU_CODE, MENU_LAUNCH } from '../../js/game/menu.js';
import { placeTurret, createTurrets } from '../../js/game/turret.js';
import { createRockets } from '../../js/game/rocket.js';
import { Zone } from '../../js/game/zone.js';
import {
  GAME_OVER_DELAY, WAVE_DELAY, RETURN_SECONDS, UPDATE_HZ, PAGE_ZONE, PAGE_CODE, PAGE_WIN,
} from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm',
  'game/debris.asm', 'game/damage.asm', 'game/enemyrocket.asm', 'game/turret.asm', 'game/turret-tables.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/stats.asm',
  'game/state.asm', 'game/mothership.asm', 'game/menu.asm', 'game/buildings.asm', 'game/shop.asm', 'game/tally.asm', 'game/map.asm', 'game/game.asm', 'game/password.asm', '../tests/spectrum/game-records.asm', '../tests/spectrum/scout-tables.asm',
];

const STATES = [STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY, STATE_BUILD, STATE_MAP];
let seed = 3131;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

test('a change of state happens only where JavaScript allows it', { skip }, async () => {
  const cases = [];
  for (const from of STATES) {
    for (let to = 0; to < STATE_COUNT; to++) {
      cases.push({
        name: `${from} to ${to}`,
        records: { state: Uint8Array.of(from, 7, 3, 4, 1), out: new Uint8Array(1) },
        code: (a) => `        ld hl, ${a.state}
        ld a, ${to}
        call state_change
        ld a, 0
        rla
        ld (${a.out}), a`,
        js: (records) => { records.out[0] = new State(records.state, 0).change(to) ? 1 : 0; },
      });
    }
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('waiting counts updates and says when the time is up', { skip }, async () => {
  const cases = [];
  for (const [timer, length] of [[0, 1], [0, 50], [48, 50], [49, 50], [50, 50], [254, 50], [255, 50], [3, 4]]) {
    cases.push({
      name: `${timer} of ${length}`,
      records: { state: Uint8Array.of(1, timer, 0, 0, 0), out: new Uint8Array(1) },
      code: (a) => `        ld hl, ${a.state}
        ld a, ${length}
        call state_wait
        ld a, 0
        rla
        ld (${a.out}), a`,
      js: (records) => { records.out[0] = new State(records.state, 0).wait(length) ? 1 : 0; },
    });
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

// A game in some state, as bytes.
function setUp(current, options = {}) {
  const generator = new Random();
  generator.seed(options.seed ?? 1 + random(60000));
  const game = new Game(generator);
  game.stats.set8(s.STATS_DIFFICULTY, options.difficulty ?? 0);
  game.state.set8(s.STATE_CURRENT, current);
  game.state.set8(s.STATE_TIMER, options.timer ?? 0);
  game.state.set8(s.STATE_WAVE, options.wave ?? 0);
  if (options.hull !== undefined) game.ship.set8(s.SHIP_HULL, options.hull);
  if (options.dead) game.ship.set8(s.SHIP_FLAGS, 0);
  if (options.empty) game.asteroids.clear();
  for (const [offset, value] of options.built ?? []) game.buildings.set8(offset, value);
  if (options.cursor !== undefined) game.state.set8(s.STATE_CURSOR, options.cursor);
  if (options.password) game.password.bytes.set(options.password);
  if (options.held) game.held.bytes.set(options.held); // the latest password: 16 letters, then 1
  const input = new Input();
  input.set8(INPUT_HELD, options.held ?? 0);
  input.set8(INPUT_PRESSED, options.pressed ?? 0);
  const all = { ...parts(game), random: generator, input, visit: { bytes: new Uint8Array(4) } };
  // In the order game-records.asm lays them out.
  return Object.fromEntries(NAMES.map((name) => [name, Uint8Array.from(all[name].bytes)]));
}

function oneUpdate(name, records, seedValue) {
  return {
    name,
    records,
    code: (a) => `
        ld bc, ${seedValue}
        call game_update`,
    js: (r) => {
      const state = r.random[0] | (r.random[1] << 8);
      const generator = new Random(r.random, 0); // which resets the state
      generator.seed(state);
      const game = new Game(new Random());
      game.random = generator;
      game.bonusPaid = r.visit[0] !== 0; // what the mothership screen shows
      game.paid = r.visit[1] | (r.visit[2] << 8) | (r.visit[3] << 16);
      for (const [part, value] of Object.entries(parts(game))) value.bytes.set(r[part]);
      const title = game.state.current === STATE_TITLE;
      // a game is started (NEW GAME, or a password tried) with the seed from the frame count
      if (title && new Input(r.input, 0).wasPressed(ACTION_FIRE) && game.state.u8(s.STATE_CURSOR) !== TITLE_PASSWORD) generator.seed(seedValue);
      // CONTINUE on the game over screen takes the seed the same way
      const keys = new Input(r.input, 0);
      const choice = keys.wasPressed(ACTION_DOWN) ? 1 : keys.wasPressed(ACTION_UP) ? 0 : game.state.u8(s.STATE_CURSOR); // after the arrow moves
      if (game.state.current === STATE_OVER && game.held.u8(s.HELD_FLAG) && choice === 0 && keys.wasPressed(ACTION_FIRE)) generator.seed(seedValue);
      game.update(new Input(r.input, 0));
      r.visit.set([game.bonusPaid ? 1 : 0, game.paid & 255, (game.paid >> 8) & 255, game.paid >> 16]);
      for (const [part, value] of Object.entries(parts(game))) r[part].set(value.bytes);
    },
  };
}

test('the title waits for Space, then starts a whole new game', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 8; c++) {
    const pressed = c % 2 ? ACTION_FIRE : ACTION_UP;
    const records = setUp(STATE_TITLE, { pressed, difficulty: c });
    records.stats[s.STATS_CREDITS] = 0x45; // what a new game must put back
    records.cargo[0] = 9;
    records.ship[s.SHIP_HULL] = 20;
    cases.push(oneUpdate(`title ${c}`, records, [0x0102, 0x7f55, 0, 0xffff][c >> 1]));
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('the title chooses NEW GAME or PASSWORD, and a password is typed, tried or given up', { skip }, async () => {
  const cases = [];
  const keys = [0, ACTION_UP, ACTION_DOWN, ACTION_FIRE, ACTION_UP | ACTION_FIRE, ACTION_DOWN | ACTION_FIRE];
  for (const cursor of [TITLE_NEW, TITLE_PASSWORD]) {
    for (const pressed of keys) cases.push(oneUpdate(`title at ${cursor}, ${pressed}`, setUp(STATE_TITLE, { pressed, cursor }), 0x0102));
  }
  // The code of a game with the first zone built, and the same with a letter changed, and rubbish.
  const first = new Game(new Random());
  for (let b = 0; b < 3; b++) first.buildings.set8(s.BUILD_LEVELS + b, 3);
  first.buildings.set8(s.BUILD_OPEN, 3);
  first.stats.credits = 0x000750;
  encodePassword(first.password, first.buildings, first.fleet, first.stats.credits);
  const good = Uint8Array.from(first.password.bytes);
  const changed = Uint8Array.from(good);
  changed[3] ^= 4;
  for (const [name, password] of [['good', good], ['changed', changed], ['rubbish', new Uint8Array(18)]]) {
    for (const pressed of [ACTION_FIRE, ACTION_UP, ACTION_RIGHT, ACTION_MOTHERSHIP, ACTION_DOWN | ACTION_LEFT]) {
      const records = setUp(STATE_TITLE, { pressed, cursor: TITLE_ENTRY, password, built: [[s.BUILD_LEVELS + 5, 2]] });
      records.stats[s.STATS_CREDITS] = 0x45;
      cases.push(oneUpdate(`typing ${name}, ${pressed}`, records, 0x7f55));
    }
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('CODE on the mothership menu opens the code page, and Space leaves it', { skip }, async () => {
  const cases = [];
  for (const [pressed, cursor] of [[ACTION_FIRE, MENU_CODE], [ACTION_DOWN, MENU_SHIPS], [ACTION_DOWN, MENU_CODE], [ACTION_UP, MENU_CODE]]) {
    cases.push(oneUpdate(`menu ${cursor}, ${pressed}`, setUp(STATE_MENU, { pressed, cursor, built: [[s.BUILD_LEVELS, 2]] }), 1));
  }
  for (const pressed of [0, ACTION_FIRE, ACTION_UP, ACTION_DOWN]) {
    cases.push(oneUpdate(`code page, ${pressed}`, setUp(STATE_BUILD, { pressed, cursor: MENU_CODE, built: [[s.BUILD_PAGE, PAGE_CODE]] }), 1));
    cases.push(oneUpdate(`victory page, ${pressed}`, setUp(STATE_BUILD, { pressed, cursor: 0, built: [[s.BUILD_PAGE, PAGE_WIN]] }), 1));
  }
  // The notice of DELTA, the last zone: Space goes on to the victory page. Of another zone it does not.
  for (const notice of [4, 1]) {
    cases.push(oneUpdate(`notice ${notice}`, setUp(STATE_BUILD, { pressed: ACTION_FIRE, cursor: 0, built: [[s.BUILD_NOTICE, notice]] }), 1));
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

// A password for the cases below: a game with the first zone built, as the latest password.
function heldCode() {
  const first = new Game(new Random());
  for (let b = 0; b < 3; b++) first.buildings.set8(s.BUILD_LEVELS + b, 3);
  first.buildings.set8(s.BUILD_OPEN, 3);
  first.stats.credits = 0x000750;
  encodePassword(first.password, first.buildings, first.fleet, first.stats.credits);
  const held = new Uint8Array(s.HELD_SIZE);
  held.set(first.password.bytes.subarray(0, 16));
  held[s.HELD_FLAG] = 1;
  return held;
}

test('game over with a password held: the arrow moves, CONTINUE restores it, TITLE goes back', { skip }, async () => {
  const cases = [];
  const held = heldCode();
  for (const cursor of [0, 1]) {
    for (const pressed of [0, ACTION_UP, ACTION_DOWN, ACTION_FIRE, ACTION_UP | ACTION_FIRE, ACTION_DOWN | ACTION_FIRE]) {
      const records = setUp(STATE_OVER, { pressed, cursor, held, built: [[s.BUILD_LEVELS + 5, 2]] });
      cases.push(oneUpdate(`over with a code, at ${cursor}, ${pressed}`, records, 0x7f55));
    }
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('the title\'s password screen starts with the latest password, or blank when none is held', { skip }, async () => {
  const cases = [];
  for (const [name, held] of [['held', heldCode()], ['none', undefined]]) {
    cases.push(oneUpdate(`password pick, ${name}`, setUp(STATE_TITLE, { pressed: ACTION_FIRE, cursor: TITLE_PASSWORD, held, password: Uint8Array.from({ length: 18 }, (_, i) => i + 1) }), 0x0102));
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('a launch holds the code of the game as it leaves, and an accepted code is held', { skip }, async () => {
  const cases = [];
  for (const built of [[], [[s.BUILD_LEVELS + 5, 2], [s.BUILD_OPEN, 3]]]) {
    cases.push(oneUpdate(`launch, ${built.length} built`, setUp(STATE_MENU, { pressed: ACTION_FIRE, cursor: 2, built }), 1));
  }
  const first = new Game(new Random());
  for (let b = 0; b < 3; b++) first.buildings.set8(s.BUILD_LEVELS + b, 3);
  first.buildings.set8(s.BUILD_OPEN, 3);
  encodePassword(first.password, first.buildings, first.fleet, 0x000750);
  cases.push(oneUpdate('accepted code', setUp(STATE_TITLE, { pressed: ACTION_FIRE, cursor: TITLE_ENTRY, password: Uint8Array.from(first.password.bytes) }), 0x7f55));
  await compareRecords(cases, { includes, slowBlock: true });
});

test('game over waits for Space and goes back to the title', { skip }, async () => {
  const cases = [];
  for (const pressed of [0, ACTION_UP, ACTION_FIRE, ACTION_FIRE | ACTION_LEFT]) {
    cases.push(oneUpdate(`over, pressed ${pressed}`, setUp(STATE_OVER, { pressed }), 1));
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('playing: an update of flying, and a destroyed ship lasts a while then ends the game', { skip }, async () => {
  const cases = [];
  const keys = [0, ACTION_UP, ACTION_LEFT, ACTION_FIRE, ACTION_LASER, ACTION_UP | ACTION_LEFT];
  for (let c = 0; c < 12; c++) {
    const records = setUp(STATE_PLAYING, {
      held: keys[c % keys.length], pressed: keys[c % keys.length] & (ACTION_FIRE | ACTION_LASER),
      difficulty: c, empty: c % 4 === 3, wave: c % 4 === 3 ? WAVE_DELAY - 1 : 0,
    });
    cases.push(oneUpdate(`flying ${c}`, records, 1));
  }
  // The wreck: shown for GAME_OVER_DELAY updates, with its explosion on the first.
  for (const [timer, hull] of [[0, 0], [1, 0], [GAME_OVER_DELAY - 2, 0], [GAME_OVER_DELAY - 1, 0]]) {
    const records = setUp(STATE_PLAYING, { timer, dead: timer > 0, hull });
    cases.push(oneUpdate(`wreck ${timer}`, records, 1));
  }
  // Destroyed in this update: an asteroid on the ship, and only a little hull left. The
  // ship's explosion starts, the debris flies and the wreck begins.
  for (const hull of [5, 20, 21]) {
    const crash = setUp(STATE_PLAYING, { hull });
    crash.asteroids[s.AST_FLAGS] = 1;
    crash.asteroids[s.AST_X + 1] = crash.ship[s.SHIP_X + 1];
    crash.asteroids[s.AST_Y + 1] = crash.ship[s.SHIP_Y + 1];
    crash.asteroids[s.AST_MASK] = 15;
    cases.push(oneUpdate(`crash with ${hull} hull left`, crash, 1));
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('M while flying starts the countdown, and the controls then lock', { skip }, async () => {
  const cases = [];
  for (const [pressed, dead] of [[0, false], [ACTION_MOTHERSHIP, false], [ACTION_MOTHERSHIP | ACTION_FIRE, false], [ACTION_MOTHERSHIP, true]]) {
    cases.push(oneUpdate(`M ${pressed}${dead ? ' dead' : ''}`,
      setUp(STATE_PLAYING, { pressed, held: pressed, dead, timer: dead ? 1 : 0 }), 1));
  }
  // While returning the keys do nothing but the ship drifts on: thrust, turn, fire and laser.
  const keys = [ACTION_UP, ACTION_LEFT, ACTION_FIRE, ACTION_LASER, ACTION_UP | ACTION_FIRE | ACTION_LEFT];
  keys.forEach((held, c) => {
    const records = setUp(STATE_RETURNING, { held, pressed: held, difficulty: c });
    records.state[s.STATE_TICKS] = c;
    records.stats[s.STATS_COUNTDOWN] = RETURN_SECONDS;
    records.laser.set([s.FLAG_LASER_MARKED, 60, 40, 0]); // a mark to fire at, which a locked ship cannot
    cases.push(oneUpdate(`returning, keys ${held}`, records, 1));
  });
  await compareRecords(cases, { includes, slowBlock: true });
});

test('the countdown counts seconds and docks at zero, paying for the ore', { skip }, async () => {
  const cases = [];
  const settings = [
    [0, 5, 0, 0], [UPDATE_HZ - 2, 5, 0, 0], [UPDATE_HZ - 1, 5, 0, 0], [UPDATE_HZ - 1, 2, 0, 0],
    [UPDATE_HZ - 1, 1, 0, 1], [UPDATE_HZ - 1, 1, 1, 0], [UPDATE_HZ - 1, 1, 1, 1], [UPDATE_HZ - 1, 1, 0, 2],
  ];
  settings.forEach(([ticks, seconds, trips, load], c) => {
    const records = setUp(STATE_RETURNING, { difficulty: c });
    records.state[s.STATE_TICKS] = ticks;
    records.stats[s.STATS_COUNTDOWN] = seconds;
    records.stats[s.STATS_TRIPS] = trips;
    records.ship[s.SHIP_FUEL] = c % 2 ? 0x10 : 0x00; // a low tank, which the mothership tops up
    records.ship[s.SHIP_FUEL + 1] = c % 2 ? 0 : 3;
    for (let t = 0; t < 4; t++) {
      records.stats[s.STATS_REQUIRED + t * 2] = load === 2 ? 0x01 : 0x03;
      records.cargo[t * 2] = load === 0 ? 0 : load === 2 ? 0x12 : 0x03 + t;
    }
    cases.push(oneUpdate(`ticks ${ticks}, seconds ${seconds}, trips ${trips}, load ${load}`, records, 1));
  });
  // A ship destroyed on the way ends the game instead of docking.
  const wreck = setUp(STATE_RETURNING, { dead: true, timer: 3 });
  wreck.stats[s.STATS_COUNTDOWN] = 3;
  cases.push(oneUpdate('wrecked while returning', wreck, 1));
  await compareRecords(cases, { includes, slowBlock: true });
});

test('at the mothership Space launches: on to the next level if this one is done', { skip }, async () => {
  const cases = [];
  for (const [pressed, done, cursor] of [[0, false, 2], [ACTION_FIRE, false, 2], [ACTION_FIRE, true, 2], [0, true, 2], [ACTION_FIRE, true, 0], [ACTION_UP | ACTION_FIRE, true, 2]]) {
    const records = setUp(STATE_MENU, { pressed, difficulty: 2 });
    records.state[s.STATE_CURSOR] = cursor;
    records.stats[s.STATS_CREDITS] = 0x30;
    records.stats[s.STATS_TRIPS] = 1;
    for (let t = 0; t < 4; t++) {
      records.stats[s.STATS_REQUIRED + t * 2] = 3;
      records.stats[s.STATS_DELIVERED + t * 2] = done ? 3 : 1;
    }
    records.ship[s.SHIP_FUEL] = 0x40;
    records.ship[s.SHIP_HULL] = 33;
    cases.push(oneUpdate(`menu, ${pressed}, ${done ? 'level done' : 'more needed'}`, records, 1));
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('the map moves its cursor, starts a game or travels, and TRAVEL opens it', { skip }, async () => {
  const cases = [];
  const moves = [0, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE, ACTION_FIRE | ACTION_DOWN];
  for (const zone of [0, 2, 3, 5]) {
    for (const pressed of moves) {
      const records = setUp(STATE_MAP, { pressed, built: [[s.BUILD_CURSOR, zone]] });
      cases.push(oneUpdate(`map at ${zone}, ${pressed}`, records, 1));
    }
  }
  const travel = setUp(STATE_MAP, { pressed: ACTION_FIRE, built: [[s.BUILD_CURSOR, 4], [s.BUILD_TRAVEL, 1]] });
  cases.push(oneUpdate('travel to zone 5', travel, 1));
  // A zone's screen showing: only Space does anything, and it moves on to the level or the mothership.
  for (const [pressed, travelling] of [[0, 0], [ACTION_DOWN, 0], [ACTION_FIRE, 0], [ACTION_FIRE, 1], [ACTION_FIRE | ACTION_RIGHT, 1]]) {
    const screen = setUp(STATE_MAP, { pressed, built: [[s.BUILD_PAGE, PAGE_ZONE], [s.BUILD_ZONE, 2], [s.BUILD_CURSOR, 2], [s.BUILD_TRAVEL, travelling]] });
    cases.push(oneUpdate(`a zone's screen, ${pressed}, travelling ${travelling}`, screen, 1));
  }
  const menu = setUp(STATE_MENU, { pressed: ACTION_FIRE, built: [[s.BUILD_ZONE, 4]] });
  menu.state[s.STATE_CURSOR] = 4;
  cases.push(oneUpdate('TRAVEL on the menu', menu, 1));
  await compareRecords(cases, { includes, slowBlock: true });
});

test('BUILD on the menu opens the building screen, which builds and goes back', { skip }, async () => {
  const stocked = [0, 2, 4, 6].map((offset) => [s.BUILD_STOCK + offset, 0x20]);
  const cases = [];
  for (const [pressed, cursor] of [[ACTION_FIRE, 3], [ACTION_FIRE, 0], [0, 3], [ACTION_UP, 3]]) {
    const records = setUp(STATE_MENU, { pressed });
    records.state[s.STATE_CURSOR] = cursor;
    cases.push(oneUpdate(`menu ${cursor}, ${pressed}`, records, 1));
  }
  for (const [pressed, cursor] of [[ACTION_FIRE, 0], [ACTION_FIRE, 2], [ACTION_FIRE, 3], [ACTION_UP, 1], [0, 1]]) {
    const records = setUp(STATE_BUILD, { pressed, built: stocked });
    records.state[s.STATE_CURSOR] = cursor;
    cases.push(oneUpdate(`building ${cursor}, ${pressed}`, records, 1));
  }
  // A new game empties what was built.
  const old = setUp(STATE_TITLE, { pressed: ACTION_FIRE, built: [[s.BUILD_LEVELS, 3], ...stocked] });
  cases.push(oneUpdate('a new game has nothing built', old, 1));
  await compareRecords(cases, { includes, slowBlock: true });
});

test('the records are where game-records.asm says', () => {
  const game = new Game(new Random());
  const records = Object.fromEntries(NAMES.map((name) => [name, parts(game)[name]?.bytes ?? new Uint8Array(name === 'visit' ? 4 : 2)]));
  const { at } = layout(records);
  const file = readFileSync(new URL('./game-records.asm', import.meta.url), 'utf8');
  for (const name of NAMES) {
    const match = file.match(new RegExp(`^${name}\\s+EQU RECORDS_AT \\+ 0x([0-9A-F]+)`, 'm'));
    assert.equal(at.state + Number.parseInt(match[1], 16), at[name], name);
  }
});

// Turrets (turrets.asm, in the game with the module in bank 2): the calls game_play makes, on one update
// each. A turret due to fire, a rocket in flight into one, one gone off by one, and the ship on one.
test('an update with turrets fires, is struck, takes hits and is crashed into as in JavaScript', { skip }, async () => {
  const cases = [];
  const scene = (name, arrange) => {
    const generator = new Random();
    generator.seed(99);
    const game = new Game(generator);
    game.state.set8(s.STATE_CURRENT, STATE_PLAYING);
    game.asteroids.clear();
    game.ship.set16(s.SHIP_X, 100 << 8);
    game.ship.set16(s.SHIP_Y, 80 << 8);
    arrange(game);
    const all = { ...parts(game), random: generator, input: new Input(), visit: { bytes: new Uint8Array(4) } };
    cases.push(oneUpdate(name, Object.fromEntries(NAMES.map((n) => [n, Uint8Array.from(all[n].bytes)])), 1));
  };
  for (const timer of [0, 1, 40]) {
    scene(`timer ${timer}`, (game) => {
      placeTurret(game.turrets, 38, 40).set8(s.TURRET_TIMER, timer);
      placeTurret(game.turrets, 214, 120).set8(s.TURRET_TIMER, timer);
    });
  }
  for (const x of [52, 60, 70]) {
    scene(`a rocket from ${x}`, (game) => {
      placeTurret(game.turrets, 38, 80);
      game.rockets.allocate().aim(x, 80, 20, 80);
    });
  }
  for (const [x, hits] of [[40, 2], [40, 1], [48, 1], [90, 1]]) {
    scene(`gone off at ${x}, ${hits} hits left`, (game) => {
      const turret = placeTurret(game.turrets, 38, 80);
      turret.set8(s.TURRET_HITS, hits);
      const rocket = game.rockets.allocate();
      rocket.aim(x, 80, 20, 80);
      rocket.explode();
    });
  }
  for (const away of [0, 12, 13]) {
    scene(`a turret ${away} away`, (game) => {
      game.ship.set16(s.SHIP_X, (102 - away) << 8);
      placeTurret(game.turrets, 102, 80);
    });
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

// An armoured turret, struck by each blast size.
test('an armoured turret takes a hit only from a big enough blast, and otherwise only sounds', { skip }, async () => {
  const cases = [];
  for (const size of [0, 1, 2, 3]) {
    for (const armoured of [false, true]) {
      const records = setUp(STATE_PLAYING, { empty: true });
      const turrets = createTurrets();
      const turret = placeTurret(turrets, 38, 80);
      if (armoured) turret.set8(s.TURRET_FLAGS, turret.u8(s.TURRET_FLAGS) | s.TURRET_ARMOURED);
      records.turrets.set(turrets.bytes);
      const rockets = createRockets();
      const rocket = rockets.allocate();
      rocket.aim(40, 80, 20, 80);
      rocket.explode();
      records.rockets.set(rockets.bytes);
      records.fleet[s.FLEET_BLAST] = size;
      cases.push(oneUpdate(`blast ${size}, ${armoured ? 'armoured' : 'plain'}`, records, 1));
    }
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

// The level and its turrets: entering a zone (from the title's map, or by travelling), a launch, the
// arrival and a turret destroyed, each as one update of the whole game.
test('turrets are counted, arrive and are destroyed as in JavaScript, and travel enters the zone', { skip }, async () => {
  const cases = [];
  const scene = (name, current, options, arrange) => {
    const records = setUp(current, options);
    arrange(records);
    cases.push(oneUpdate(name, records, 1));
  };
  const levelIn = (records, zone, level) => { records.zone[s.ZONE_LEVEL + zone] = level; };
  for (const [zone, level] of [[0, 0x02], [0, 0x03], [3, 0x01], [5, 0x12]]) {
    scene(`begin in zone ${zone} at ${level}`, STATE_MAP, { pressed: ACTION_FIRE, built: [[s.BUILD_PAGE, PAGE_ZONE], [s.BUILD_ZONE, zone]] },
      (records) => levelIn(records, zone, level));
    scene(`travel to zone ${zone} at ${level}`, STATE_MAP, { pressed: ACTION_FIRE, built: [[s.BUILD_TRAVEL, 1], [s.BUILD_CURSOR, zone], [s.BUILD_ZONE, 1]] },
      (records) => levelIn(records, zone, level));
  }
  scene('travel to the zone in hand', STATE_MAP, { pressed: ACTION_FIRE, built: [[s.BUILD_TRAVEL, 1], [s.BUILD_CURSOR, 2], [s.BUILD_ZONE, 2]] },
    (records) => { records.stats[s.STATS_DELIVERED] = 3; });
  for (const left of [0, 1, 2]) {
    scene(`launch with ${left} left`, STATE_MENU, { pressed: ACTION_FIRE, cursor: MENU_LAUNCH }, (records) => {
      records.stats[s.STATS_TURRETS] = left;
      records.stats[s.STATS_REQUIRED] = 9;
    });
  }
  scene('launch into level 5', STATE_MENU, { pressed: ACTION_FIRE, cursor: MENU_LAUNCH }, (records) => {
    records.stats[s.STATS_LEVEL] = 4;
    records.stats.fill(0, s.STATS_DELIVERED, s.STATS_TRIPS);
  });
  for (const [wait, left, zone] of [[2, 2, 3], [1, 2, 3], [1, 1, 0], [0, 2, 3]]) {
    scene(`waiting ${wait}, ${left} to come in zone ${zone}`, STATE_PLAYING, { built: [[s.BUILD_ZONE, zone]] }, (records) => {
      records.stats[s.STATS_TURRET_WAIT] = wait;
      records.stats[s.STATS_TURRETS] = left;
      const figures = new Zone();
      figures.reset();
      figures.load(zone);
      records.zone.set(figures.bytes);
    });
  }
  for (const left of [0, 1, 2]) {
    scene(`a turret destroyed with ${left} counted`, STATE_PLAYING, { empty: true }, (records) => {
      const turrets = createTurrets();
      placeTurret(turrets, 38, 80).set8(s.TURRET_HITS, 1);
      records.turrets.set(turrets.bytes);
      const rockets = createRockets();
      const rocket = rockets.allocate();
      rocket.aim(40, 80, 20, 80);
      rocket.explode();
      records.rockets.set(rockets.bytes);
      records.stats[s.STATS_TURRETS] = left;
    });
  }
  await compareRecords(cases, { includes, slowBlock: true });
});

test('a level with turrets left, the BUILD lock, a password and the smaller waves are as in JavaScript', { skip }, async () => {
  const cases = [];
  const scene = (name, current, options, arrange = () => {}) => {
    const records = setUp(current, options);
    arrange(records);
    cases.push(oneUpdate(name, records, 1));
  };
  const inZone = (records, zone) => {
    const figures = new Zone();
    figures.reset();
    figures.load(zone);
    records.zone.set(figures.bytes);
  };
  // All the ore asked for delivered, `left` turrets still standing.
  const filled = (records, zone, left) => {
    inZone(records, zone);
    for (let t = 0; t < 4; t++) {
      records.stats[s.STATS_REQUIRED + t * 2] = 3;
      records.stats[s.STATS_DELIVERED + t * 2] = 3;
    }
    records.stats[s.STATS_TURRETS] = left;
    records.stats[s.STATS_GOAL] = zone >= 3 ? 1 : 0;
  };
  for (const [zone, left] of [[3, 0], [3, 1], [5, 2], [1, 1]]) {
    scene(`launch in zone ${zone} with ${left} left`, STATE_MENU, { pressed: ACTION_FIRE, cursor: MENU_LAUNCH, built: [[s.BUILD_ZONE, zone]] },
      (records) => filled(records, zone, left));
    scene(`dock in zone ${zone} with ${left} left`, STATE_RETURNING, { built: [[s.BUILD_ZONE, zone]] }, (records) => {
      filled(records, zone, left);
      records.state[s.STATE_TICKS] = UPDATE_HZ - 1;
      records.stats[s.STATS_COUNTDOWN] = 1;
    });
  }
  for (const [zone, beaten] of [[2, 0], [3, 0], [3, 0x08], [4, 0x08], [5, 0x20]]) {
    scene(`BUILD in zone ${zone}, beaten ${beaten}`, STATE_MENU, { pressed: ACTION_FIRE, cursor: 3, built: [[s.BUILD_ZONE, zone], [s.BUILD_BEATEN, beaten]] });
  }
  // A password with a building in zone 5 (ZETA), and one with none there.
  for (const building of [0, 2]) {
    const game = new Game(new Random());
    game.start();
    game.buildings.set8(s.BUILD_OPEN, 0x3f);
    for (let i = 0; i < 9; i++) game.buildings.set8(s.BUILD_LEVELS + i, 3);
    game.buildings.set8(s.BUILD_LEVELS + 15, building);
    game.buildings.set8(s.BUILD_ZONE, 5);
    encodePassword(game.password, game.buildings, game.fleet, 0);
    scene(`password, ZETA at ${building}`, STATE_TITLE, { pressed: ACTION_FIRE, cursor: TITLE_ENTRY, password: game.password.bytes });
  }
  // The sky is clear and the wave is due: two turrets left, none left, and a zone with one.
  for (const [zone, left] of [[3, 2], [3, 0], [0, 1]]) {
    scene(`a wave in zone ${zone}, ${left} left`, STATE_PLAYING, { empty: true, wave: WAVE_DELAY - 1, difficulty: 8 }, (records) => {
      inZone(records, zone);
      records.stats[s.STATS_TURRETS] = left;
    });
  }
  await compareRecords(cases, { includes, slowBlock: true });
});
