import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { EFFECT_TABLE } from '../js/game/tables.js';
import {
  STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_MAP,
} from '../js/game/state.js';
import {
  STATE_CURRENT, SHIP_FLAGS, SHIP_HULL, FLAG_THRUSTING, FLAG_LASER_ON, LASER_FLAGS, LASER_X,
  HEARD_FLASH, BUILD_CURSOR,
  STATS_FUEL, STATS_COUNTDOWN, STATS_CREDITS, STATS_DELIVERED, STATS_REQUIRED, CARGO_COUNTS,
  FLAG_ACTIVE, REC_FLAGS, CHAN_EFFECT, CHAN_SIZE, SND_CHANNELS,
} from '../js/game/structs.js';
import {
  EFFECT_ENGINE, EFFECT_LASER_ON, EFFECT_LASER_OFF, EFFECT_PICKUP, EFFECT_LAUNCH, EFFECT_BUY, EFFECT_EXPLOSION,
  EFFECT_HIT, EFFECT_LEVEL_COMPLETE, EFFECT_COUNTDOWN, EFFECT_WARNING, EFFECT_PING, EFFECT_TURRET_FIRE, MAP_DELAY,
  WARNING_PERIOD, WARNING_FLASH, FLASH_FUEL, FLASH_HULL, EFFECT_COUNT, FUEL_LOW_BAR, HULL_LOW_BAR, HULL_MAX,
} from '../js/game/constants.js';

// A game on `screen`, with the events module that has already seen it once.
function setup(screen = STATE_PLAYING) {
  const game = new Game(new Random());
  game.state.set8(STATE_CURRENT, screen);
  game.stats.set8(STATS_FUEL, 80);
  const effects = new Effects();
  effects.reset();
  return { game, effects, listen: () => updateEvents(game.heard, effects, EFFECT_TABLE, game) };
}

// The effects now on the player's channels, by number.
const playing = (effects) => [0, 1, 2]
  .map((c) => effects.u8(SND_CHANNELS + c * CHAN_SIZE + CHAN_EFFECT) - 1)
  .filter((id) => id >= 0).sort((a, b) => a - b);

// Sees the game as it is, then runs `change` and sees it again, returning what was started.
function after(screen, change) {
  const { game, effects, listen } = setup(screen);
  listen();
  effects.reset(); // forget anything started by the first look
  change(game);
  listen();
  return playing(effects);
}

test('the table has an effect for every number', () => {
  assert.equal(EFFECT_TABLE.length, EFFECT_COUNT * 8);
  for (let id = 0; id < EFFECT_COUNT; id++) {
    assert.ok(EFFECT_TABLE[id * 8] >= 1, `effect ${id} needs a priority`);
    assert.ok(EFFECT_TABLE[id * 8 + 1] >= 1, `effect ${id} needs a length`);
    assert.ok(EFFECT_TABLE[id * 8 + 5] <= 15, `effect ${id} volume`);
    assert.ok((EFFECT_TABLE[id * 8 + 7] & 0x1f) <= 31, `effect ${id} noise`);
  }
});

test('warnings have the highest priorities, and the engine the lowest', () => {
  const priority = (id) => EFFECT_TABLE[id * 8];
  for (let id = 0; id < EFFECT_COUNT; id++) {
    if (id !== EFFECT_ENGINE) assert.ok(priority(id) > priority(EFFECT_ENGINE));
    if (![EFFECT_WARNING, EFFECT_COUNTDOWN].includes(id)) {
      assert.ok(priority(id) < priority(EFFECT_COUNTDOWN));
    }
  }
});

test('the engine sounds while the ship thrusts', () => {
  assert.deepEqual(after(STATE_PLAYING, () => {}), []);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.ship.set8(SHIP_FLAGS, FLAG_ACTIVE | FLAG_THRUSTING)),
    [EFFECT_ENGINE]);
  assert.deepEqual(after(STATE_RETURNING, (g) => g.ship.set8(SHIP_FLAGS, FLAG_ACTIVE | FLAG_THRUSTING)),
    [EFFECT_ENGINE]);
});

test('low fuel or low hull sounds a warning', () => {
  assert.deepEqual(after(STATE_PLAYING, (g) => g.stats.set8(STATS_FUEL, FUEL_LOW_BAR - 1)),
    [EFFECT_WARNING]);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.stats.set8(STATS_FUEL, FUEL_LOW_BAR)), []);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.ship.set8(SHIP_HULL, HULL_LOW_BAR - 1)),
    [EFFECT_HIT, EFFECT_WARNING]); // the hull dropped, so it was a hit too
});

// Listens for `updates` updates. Returns those on which a warning started, and those on
// which the panel was to show each bar red.
function warnings(game, effects, listen, updates) {
  const started = [];
  const flashes = [];
  for (let update = 0; update < updates; update++) {
    effects.reset();
    listen();
    if (playing(effects).includes(EFFECT_WARNING)) started.push(update);
    flashes.push(game.heard.u8(HEARD_FLASH));
  }
  return { started, flashes };
}

test('the warning repeats every 10 seconds, and its bar flashes red for about 2', () => {
  const { game, effects, listen } = setup();
  game.stats.set8(STATS_FUEL, 0);
  const { started, flashes } = warnings(game, effects, listen, WARNING_PERIOD * 2 + 1);
  assert.deepEqual(started, [0, WARNING_PERIOD, WARNING_PERIOD * 2]);
  const red = flashes.slice(0, WARNING_PERIOD);
  assert.ok(red.every((flash) => flash === 0 || flash === FLASH_FUEL));
  assert.equal(red[0], FLASH_FUEL, 'red as the sound starts');
  assert.equal(red.filter(Boolean).length, WARNING_FLASH / 2, 'on half the time');
  assert.ok(red.lastIndexOf(FLASH_FUEL) < WARNING_FLASH);
  assert.equal(red.filter((flash, i) => flash && !red[i - 1]).length, 3, 'three flashes');
});

test('the second of fuel and hull to run low warns at once, and both flash', () => {
  const { game, effects, listen } = setup();
  game.stats.set8(STATS_FUEL, 0);
  warnings(game, effects, listen, 100);
  game.ship.set8(SHIP_HULL, HULL_LOW_BAR - 1);
  const { started, flashes } = warnings(game, effects, listen, 1);
  assert.deepEqual(started, [0]);
  assert.deepEqual(flashes, [FLASH_FUEL | FLASH_HULL]);
});

test('putting it right stops the flash, and running low again warns at once', () => {
  const { game, effects, listen } = setup();
  game.stats.set8(STATS_FUEL, 0);
  warnings(game, effects, listen, 3);
  game.stats.set8(STATS_FUEL, 80);
  assert.deepEqual(warnings(game, effects, listen, 2), { started: [], flashes: [0, 0] });
  game.stats.set8(STATS_FUEL, 0);
  assert.deepEqual(warnings(game, effects, listen, 2).started, [0]);
});

test('a wrecked ship has no warnings', () => {
  assert.deepEqual(after(STATE_PLAYING, (g) => {
    g.ship.set8(SHIP_FLAGS, 0);
    g.ship.set8(SHIP_HULL, 0);
    g.stats.set8(STATS_FUEL, 0);
  }), [EFFECT_HIT]);
});

test('a rocket launched, a blast starting and a hit each sound once', () => {
  assert.deepEqual(after(STATE_PLAYING, (g) => g.rockets.records[1].set8(REC_FLAGS, 1)),
    [EFFECT_LAUNCH]);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.explosions.records[2].set8(REC_FLAGS, 1)),
    [EFFECT_EXPLOSION]);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.ship.set8(SHIP_HULL, HULL_MAX - 20)),
    [EFFECT_HIT]);
  // A rocket that is already in flight, or that has gone, makes no sound.
  const { game, effects, listen } = setup();
  game.rockets.records[0].set8(REC_FLAGS, 1);
  listen();
  effects.reset();
  listen();
  assert.deepEqual(playing(effects), []);
  game.rockets.records[0].set8(REC_FLAGS, 0);
  listen();
  assert.deepEqual(playing(effects), []);
});

test('ore picked up sounds, but ore lost to a hit does not', () => {
  assert.deepEqual(after(STATE_PLAYING, (g) => g.cargo.set8(CARGO_COUNTS, 1)), [EFFECT_PICKUP]);
  const hurt = after(STATE_PLAYING, (g) => {
    g.cargo.set8(CARGO_COUNTS, 1);
    g.ship.set8(SHIP_HULL, HULL_MAX - 20);
  });
  assert.deepEqual(hurt, [EFFECT_HIT]);
});

test('the countdown ticks each second, and not on the update it starts', () => {
  assert.deepEqual(after(STATE_RETURNING, (g) => g.stats.set8(STATS_COUNTDOWN, 5)), [EFFECT_COUNTDOWN]);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.stats.set8(STATS_COUNTDOWN, 5)), []);
  const { game, effects, listen } = setup(STATE_PLAYING);
  listen();
  game.state.set8(STATE_CURRENT, STATE_RETURNING);
  game.stats.set8(STATS_COUNTDOWN, 5);
  listen();
  assert.deepEqual(playing(effects), []);
});

test('a turret firing sounds when a rocket of its appears, and not while it flies or when it ends', () => {
  const { game, effects, listen } = setup();
  const heard = () => {
    effects.reset();
    listen();
    return playing(effects);
  };
  listen();
  game.enemyRockets.records[0].set8(REC_FLAGS, FLAG_ACTIVE);
  assert.deepEqual(heard(), [EFFECT_TURRET_FIRE]);
  assert.deepEqual(heard(), [], 'still flying');
  game.enemyRockets.records[1].set8(REC_FLAGS, FLAG_ACTIVE);
  assert.deepEqual(heard(), [EFFECT_TURRET_FIRE], 'a second shot');
  game.enemyRockets.records[0].set8(REC_FLAGS, 0);
  assert.deepEqual(heard(), [], 'one ended');
  assert.deepEqual(after(STATE_MENU, (g) => g.enemyRockets.records[0].set8(REC_FLAGS, FLAG_ACTIVE)), [], 'only while flying');
});

test('the turret shot is lower and rougher than the launch and well away from the alarm', () => {
  const row = (id) => EFFECT_TABLE.subarray(id * 8, id * 8 + 8);
  const shot = row(EFFECT_TURRET_FIRE);
  assert.ok(shot[2] + (shot[3] << 8) > row(EFFECT_LAUNCH)[2], 'a longer period than the launch');
  assert.ok((shot[7] & 31) > (row(EFFECT_LAUNCH)[7] & 31), 'more noise');
  assert.ok(shot[0] < row(EFFECT_WARNING)[0], 'the alarm wins');
  assert.ok(shot[2] + (shot[3] << 8) >= 252, 'no higher than the laser beeps');
});

test('the laser sounds when it goes on and off, and not while its cursor moves', () => {
  const { game, effects, listen } = setup();
  const heard = () => {
    effects.reset();
    listen();
    return playing(effects);
  };
  listen();
  game.laser.set8(LASER_FLAGS, FLAG_LASER_ON);
  assert.deepEqual(heard(), [EFFECT_LASER_ON]);
  game.laser.set8(LASER_X, 40);
  assert.deepEqual(heard(), []);
  game.laser.set8(LASER_FLAGS, 0);
  assert.deepEqual(heard(), [EFFECT_LASER_OFF]);
  assert.deepEqual(heard(), []);
});

test('buying sounds on the mothership screen, and reaching it does not', () => {
  assert.deepEqual(after(STATE_MENU, (g) => g.stats.set8(STATS_CREDITS, 0x12)), [EFFECT_BUY]);
  assert.deepEqual(after(STATE_MENU, () => {}), []);
  assert.deepEqual(after(STATE_RETURNING, (g) => {
    g.state.set8(STATE_CURRENT, STATE_MENU);
    g.stats.set8(STATS_REQUIRED, 9); // the level is not done
    g.stats.set8(STATS_CREDITS, 0x40); // the delivery's pay
  }), []);
});

test('finishing a level sounds when the mothership screen opens', () => {
  const dock = (complete) => (g) => {
    g.state.set8(STATE_CURRENT, STATE_MENU);
    g.stats.set8(STATS_REQUIRED, 5);
    g.stats.set8(STATS_DELIVERED, complete ? 5 : 4);
  };
  // The other ore types ask for nothing in these tests, so only the first decides.
  assert.deepEqual(after(STATE_RETURNING, dock(true)), [EFFECT_LEVEL_COMPLETE]);
  assert.deepEqual(after(STATE_RETURNING, dock(false)), []);
});

test('the map pings when the frame moves to another zone, and not otherwise', () => {
  assert.deepEqual(after(STATE_MAP, (g) => g.buildings.set8(BUILD_CURSOR, 1)), [EFFECT_PING]);
  assert.deepEqual(after(STATE_MAP, () => {}), []); // an edge: the frame stayed
  // Arriving on the map, with the frame on another zone than it was last, is silent.
  assert.deepEqual(after(STATE_MENU, (g) => {
    g.buildings.set8(BUILD_CURSOR, 4);
    g.state.set8(STATE_CURRENT, STATE_MAP);
  }), []);
  // The ping is a low note plucked again and again (the echo flag), and it ends before the next
  // move of the frame can start another.
  assert.ok(EFFECT_TABLE[EFFECT_PING * 8 + 1] < MAP_DELAY);
  assert.ok(EFFECT_TABLE[EFFECT_PING * 8 + 7] & 0x20);
  assert.ok(EFFECT_TABLE[EFFECT_PING * 8 + 2] + 256 * EFFECT_TABLE[EFFECT_PING * 8 + 3] >= 250);
});

test('the title and game over screens are silent', () => {
  for (const screen of [STATE_TITLE, STATE_OVER]) {
    assert.deepEqual(after(screen, (g) => {
      g.ship.set8(SHIP_FLAGS, FLAG_ACTIVE | FLAG_THRUSTING);
      g.stats.set8(STATS_FUEL, 0);
      g.stats.set8(STATS_CREDITS, 9);
      g.rockets.records[0].set8(REC_FLAGS, 1);
    }), []);
  }
});

test('a game with nothing happening makes no sound', () => {
  const { effects, listen } = setup();
  for (let i = 0; i < 30; i++) listen();
  assert.deepEqual(playing(effects), []);
});

// What an effect puts on the first channel, one entry for each update it lasts: the tone
// period, or 0 when it is silent.
function tones(id) {
  const effects = new Effects();
  effects.reset();
  effects.request(EFFECT_TABLE, id);
  return Array.from({ length: EFFECT_TABLE[id * 8 + 1] }, () => {
    effects.update(EFFECT_TABLE);
    return effects.regs[8] === 0 ? 0 : effects.regs[0] | (effects.regs[1] << 8);
  });
}

// A shorter period is a higher note: half the period is an octave up.
test('the alarm goes low, high, low, an octave apart', () => {
  assert.deepEqual(tones(EFFECT_WARNING), [126, 126, 126, 126, 63, 63, 63, 63, 126, 126, 126, 126]);
});

test('the laser beeps three times going on, and falls an octave going off, both well below the alarm', () => {
  assert.deepEqual(tones(EFFECT_LASER_ON), [252, 0, 252, 0, 252]);
  assert.deepEqual(tones(EFFECT_LASER_OFF), [252, 252, 252, 252, 504, 504, 504, 504]);
});
