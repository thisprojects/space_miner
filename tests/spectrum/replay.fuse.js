// Runs in Fuse: npm run test:spectrum
//
// Whole games: the same recorded keys go to the JavaScript game and to the Z80 game, from the
// same records and seed, and after every update a checksum of every record must agree. Only
// game_update runs: drawing is not part of the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { recordCase, layout } from '../../tools/fuse/records.js';
import { NAMES, recordsOf } from './game-records.js';
import { Game } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import {
  Input, INPUT_HELD, INPUT_PRESSED, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE,
  ACTION_LASER, ACTION_MOTHERSHIP,
} from '../../js/game/input.js';
import {
  STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER,
} from '../../js/game/state.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing || (process.env.REPLAY_JS_ONLY ? 'JavaScript only' : false);
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', 'game/ship.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm',
  'game/debris.asm', 'game/damage.asm', 'game/level.asm', 'game/waves.asm', 'game/stats.asm',
  'game/state.asm', 'game/mothership.asm', 'game/menu.asm', 'game/game.asm',
  '../tests/spectrum/game-records.asm',
];

const SUMS = 0xdc00; // the harness's results area, so that it reads them where they are
const NEW_GAME_SEED = 0x1d5b; // what the title is given when Space starts a game
const MOST = 1500; // updates in one run: 2 bytes each must fit one screen of results

// ---- The keys --------------------------------------------------------------------------

// A reproducible player: holds a direction for a while, turns the laser on to place a mark,
// moves it, turns it off, fires, and so on. Each entry is the keys held in one update.
function player(seed, updates) {
  let state = seed;
  const roll = (n) => { state = (state * 1103515245 + 12345) & 0x7fffffff; return (state >> 8) % n; };
  const keys = [];
  const hold = (bits, length) => { for (let i = 0; i < length && keys.length < updates; i++) keys.push(bits); };
  while (keys.length < updates) {
    const what = roll(10);
    if (what < 4) {
      hold([ACTION_UP, ACTION_LEFT, ACTION_RIGHT, ACTION_UP | ACTION_LEFT, ACTION_UP | ACTION_RIGHT][roll(5)], 3 + roll(14));
    } else if (what < 7) {
      // Aim: laser on, move the mark, laser off, fire.
      hold(ACTION_LASER, 1);
      hold([ACTION_LEFT, ACTION_RIGHT, ACTION_UP, ACTION_DOWN, ACTION_LEFT | ACTION_UP][roll(5)], 2 + roll(12));
      hold(0, 1);
      hold(ACTION_LASER, 1);
      hold(0, 1);
      hold(ACTION_FIRE, 1);
      hold(0, 1 + roll(3));
      if (roll(2)) { hold(ACTION_FIRE, 1); hold(0, 2); }
    } else if (what < 9) {
      hold(0, 4 + roll(20));
    } else {
      hold(ACTION_FIRE, 1);
      hold(0, 1);
    }
  }
  return keys;
}

// ---- Both games ------------------------------------------------------------------------

function checksum(records) {
  let first = 0;
  let second = 0;
  for (const name of NAMES) {
    for (const byte of records[name]) {
      first = (first + byte) & 0xffff;
      second = (second + first) & 0xffff;
    }
  }
  return second;
}

// A game as a scenario sets it up, and the generator it was given.
function begin(setUp) {
  const generator = new Random();
  const game = new Game(generator);
  setUp?.(game, generator);
  return { game, generator, input: new Input() };
}

// Plays the keys through JavaScript. Returns the checksum after each update, the records at
// the end, and what happened on the way (to show that a scenario goes where it should).
function playJs(scenario, keys) {
  const { game, generator, input } = begin(scenario.setUp);
  const start = recordsOf(game, generator, input);
  const sums = [];
  const seen = { states: new Set(), levels: new Set(), rockets: 0, rings: 0, ore: 0, crashes: 0, bought: 0, carried: 0, paid: 0, waves: 0 };
  let asteroids = game.asteroids.activeCount();
  let previous = 0;
  let hull = game.ship.hull;
  let credits = game.stats.credits;
  for (const held of keys) {
    input.set8(INPUT_HELD, held);
    input.set8(INPUT_PRESSED, held & ~previous & 0xff);
    previous = held;
    if (game.state.current === STATE_TITLE && input.wasPressed(ACTION_FIRE)) generator.seed(NEW_GAME_SEED);
    game.update(input);
    sums.push(checksum(recordsOf(game, generator, input)));
    const now = game.asteroids.activeCount();
    if (asteroids === 0 && now > 0) seen.waves++; // a wave came in
    asteroids = now;
    seen.states.add(game.state.current);
    seen.levels.add(game.stats.u8(s.STATS_LEVEL));
    if (game.rockets.activeCount()) seen.rockets++;
    if (game.explosions.activeCount()) seen.rings++;
    if (game.ore.activeCount()) seen.ore++;
    if (game.ship.hull < hull) seen.crashes++;
    for (let t = 0; t < 4; t++) seen.carried = Math.max(seen.carried, game.cargo.digits(t));
    seen.paid = Math.max(seen.paid, game.paid);
    if (game.stats.credits < credits) seen.bought++;
    hull = game.ship.hull;
    credits = game.stats.credits;
  }
  return { start, sums, end: recordsOf(game, generator, input), seen };
}

// The same keys through the Z80 game, from the same records: returns the checksums, and the
// records at the end.
async function playZ80(start, keys) {
  const { size } = layout(start);
  const base = recordCase({
    records: start,
    code: (a) => `
        LOCAL r_again, r_over, r_checksum, r_sum, r_carried, r_script, r_previous, r_script_at, r_sums_at, r_left
        jp r_over
r_script: DEFB ${keys.join(', ')}
r_previous:   DEFB 0
r_script_at:  DEFW 0
r_sums_at:    DEFW 0
r_left:       DEFW 0
r_checksum:                               ; BC = the sum of the sums of every record byte
        ld hl, ${a.state}
        ld de, 0
        ld bc, 0
r_sum:    ld a, (hl)
        add a, e
        ld e, a
        jr nc, r_carried
        inc d
r_carried:
        ld a, c
        add a, e
        ld c, a
        ld a, b
        adc a, d
        ld b, a
        inc hl
        ld a, l
        cp ${(a.state + size) & 0xff}
        jr nz, r_sum
        ld a, h
        cp ${(a.state + size) >> 8}
        jr nz, r_sum
        ret
r_over:
        ld hl, r_script
        ld (r_script_at), hl
        ld hl, ${SUMS}
        ld (r_sums_at), hl
        ld hl, ${keys.length}
        ld (r_left), hl
        xor a
        ld (r_previous), a
r_again:
        ld hl, (r_script_at)
        ld a, (hl)
        inc hl
        ld (r_script_at), hl
        ld c, a
        ld a, (r_previous)
        cpl
        and c
        ld (${a.input + INPUT_PRESSED}), a    ; what went down since the last update
        ld a, c
        ld (r_previous), a
        ld (${a.input + INPUT_HELD}), a
        ld bc, ${NEW_GAME_SEED}
        call game_update
        call r_checksum
        ld hl, (r_sums_at)
        ld (hl), c
        inc hl
        ld (hl), b
        inc hl
        ld (r_sums_at), hl
        ld hl, (r_left)
        dec hl
        ld (r_left), hl
        ld a, h
        or l
        jr nz, r_again`,
  });
  const sumsCase = { ...base, result: [SUMS, keys.length * 2] };
  const [bytes] = await runZ80([sumsCase], { includes, timeout: 900000 });
  return Array.from({ length: keys.length }, (_, i) => bytes[i * 2] | (bytes[i * 2 + 1] << 8));
}

// Runs a scenario, and on a difference says which update and which records.
async function replay(scenario, length) {
  const keys = scenario.keys.slice(0, length);
  const js = playJs(scenario, keys);
  const z80 = await playZ80(js.start, keys);
  const first = js.sums.findIndex((sum, i) => sum !== z80[i]);
  if (first >= 0) {
    // Play on to just that update, and show the records that differ.
    const upTo = keys.slice(0, first + 1);
    const again = playJs(scenario, upTo);
    const { size } = layout(again.start);
    assert.fail(`${scenario.name}: the games part at update ${first} of ${keys.length} (state ${[...js.seen.states]}), ${size} bytes of records`);
  }
  return js;
}

// ---- Recorded games --------------------------------------------------------------------

const press = (bits) => [bits, 0]; // one update with the keys down, one with them up
const idle = (n) => Array(n).fill(0);
const SPACE = press(ACTION_FIRE);

// Menu keys at the mothership: the arrow starts on launch.
const MENU = [
  ...press(ACTION_UP), ...press(ACTION_FIRE), // repair
  ...press(ACTION_FIRE), // and again
  ...press(ACTION_UP), ...press(ACTION_FIRE), // fuel
  ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_FIRE), // launch
];

// 1. A whole game from the title: some flying and shooting, home with whatever was collected,
//    and on until the ship is wrecked, then the title and another game.
const fresh = {
  name: 'a game from the title',
  states: [STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU],
  paid: 0,
  keys: [
    ...idle(3), ...SPACE, ...player(1, 500), ...press(ACTION_MOTHERSHIP), ...player(2, 130),
    ...MENU, ...player(3, 300),
  ],
};

// Starts a game, as the title does, and returns the game in its first level.
function startGame(game, generator) {
  generator.seed(NEW_GAME_SEED);
  const input = new Input();
  input.set8(INPUT_PRESSED, ACTION_FIRE);
  game.update(input);
}

// 2. Ore all round the ship, so that it picks some up; home with it, paid for it, and the
//    credits spent in the menu.
const picks = {
  name: 'ore picked up, delivered and spent',
  states: [STATE_PLAYING, STATE_RETURNING, STATE_MENU],
  paid: 0x40,
  waves: 1,
  setUp(game, generator) {
    startGame(game, generator);
    for (let t = 0; t < 4; t++) {
      const piece = game.ore.records[t];
      piece.set8(s.ORE_FLAGS, 1);
      piece.set8(s.ORE_X + 1, game.ship.x + 2 + t);
      piece.set8(s.ORE_Y + 1, game.ship.y + 3 - t);
      piece.set8(s.ORE_TYPE, t);
      piece.set8(s.ORE_TIMER, 200);
    }
    game.asteroids.clear(); // an empty sky, so that the next wave comes in after its delay
    game.stats.credits = 0x000050;
    game.ship.set8(s.SHIP_HULL, 50);
    game.ship.set16(s.SHIP_FUEL, 400);
  },
  keys: [
    ...player(8, 30), ...press(ACTION_MOTHERSHIP), ...player(108, 130), ...MENU, ...player(208, 600),
  ],
};

// 3. A rich start: ore enough to finish the level on the first trip home, a low tank and
//    hull, so that docking pays the bonus and the next level is harder, and the ship is wrecked.
const rich = {
  name: 'a delivery that finishes the level, then a wreck',
  states: [STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER],
  paid: 0x100,
  setUp(game, generator) {
    startGame(game, generator);
    for (let t = 0; t < 4; t++) {
      game.stats.set16(s.STATS_REQUIRED + t * 2, 0x0002);
      game.cargo.set16(s.CARGO_COUNTS + t * 2, 0x0005 + t);
    }
    game.stats.credits = 0x000120;
    game.ship.set16(s.SHIP_FUEL, 100);
    game.ship.set8(s.SHIP_HULL, 30);
  },
  keys: [
    ...player(5, 60), ...press(ACTION_MOTHERSHIP), ...player(6, 130), ...MENU, ...player(7, 700),
    ...SPACE, ...idle(60), ...SPACE, ...idle(10), ...SPACE, ...player(8, 150),
  ],
};

export const scenarios = [fresh, picks, rich];
export { playJs, player };

// Where each game must have gone, or the recording no longer shows what it should.
function assertWentEverywhere({ name, states, paid, waves = 0 }, seen) {
  assert.ok(seen.waves >= waves, `${name}: ${seen.waves} waves came in`);
  assert.ok(paid === 0 || seen.carried > 0, `${name}: nothing was ever carried`);
  assert.ok(seen.rockets > 5 && seen.rings > 5, `${name}: rockets ${seen.rockets}, rings ${seen.rings}`);
  assert.ok(seen.ore > 5, `${name}: ore ${seen.ore}`);
  assert.ok(seen.paid >= paid, `${name}: the most paid was ${seen.paid.toString(16)}`);
  assert.deepEqual([...seen.states].sort(), states, `${name}: states`);
}

for (const scenario of scenarios) {
  test(`replay: ${scenario.name}`, { skip }, async (t) => {
    assert.ok(scenario.keys.length <= MOST, `${scenario.keys.length} updates is too many for one run`);
    const seen = (await replay(scenario, scenario.keys.length)).seen;
    t.diagnostic(`${scenario.keys.length} updates; states ${[...seen.states]}, levels ${[...seen.levels]}, `
      + `rockets in flight ${seen.rockets}, rings ${seen.rings}, ore ${seen.ore}, hull hits ${seen.crashes}, waves ${seen.waves}, `
      + `bought ${seen.bought}`);
    assertWentEverywhere(scenario, seen);
  });
}
