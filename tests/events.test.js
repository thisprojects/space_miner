import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { EFFECT_TABLE } from '../js/game/tables.js';
import {
  STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER,
} from '../js/game/state.js';
import {
  STATE_CURRENT, SHIP_FLAGS, SHIP_HULL, FLAG_THRUSTING, FLAG_LASER_ON, LASER_FLAGS, LASER_X,
  STATS_FUEL, STATS_COUNTDOWN, STATS_CREDITS, STATS_DELIVERED, STATS_REQUIRED, CARGO_COUNTS,
  FLAG_ACTIVE, REC_FLAGS, CHAN_EFFECT, CHAN_SIZE, SND_CHANNELS,
} from '../js/game/structs.js';
import {
  EFFECT_ENGINE, EFFECT_CURSOR, EFFECT_PICKUP, EFFECT_LAUNCH, EFFECT_BUY, EFFECT_EXPLOSION,
  EFFECT_HIT, EFFECT_LEVEL_COMPLETE, EFFECT_COUNTDOWN, EFFECT_LOW_FUEL, EFFECT_LOW_HULL,
  EFFECT_COUNT, FUEL_LOW_BAR, HULL_LOW_BAR, HULL_MAX,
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
    assert.ok(EFFECT_TABLE[id * 8 + 7] <= 31, `effect ${id} noise`);
  }
});

test('warnings have the highest priorities, and the engine the lowest', () => {
  const priority = (id) => EFFECT_TABLE[id * 8];
  for (let id = 0; id < EFFECT_COUNT; id++) {
    if (id !== EFFECT_ENGINE) assert.ok(priority(id) > priority(EFFECT_ENGINE));
    if (![EFFECT_LOW_FUEL, EFFECT_LOW_HULL, EFFECT_COUNTDOWN].includes(id)) {
      assert.ok(priority(id) < priority(EFFECT_COUNTDOWN));
    }
  }
  assert.ok(priority(EFFECT_LOW_HULL) > priority(EFFECT_LOW_FUEL));
});

test('the engine sounds while the ship thrusts', () => {
  assert.deepEqual(after(STATE_PLAYING, () => {}), []);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.ship.set8(SHIP_FLAGS, FLAG_ACTIVE | FLAG_THRUSTING)),
    [EFFECT_ENGINE]);
  assert.deepEqual(after(STATE_RETURNING, (g) => g.ship.set8(SHIP_FLAGS, FLAG_ACTIVE | FLAG_THRUSTING)),
    [EFFECT_ENGINE]);
});

test('low fuel and low hull sound until they are put right', () => {
  assert.deepEqual(after(STATE_PLAYING, (g) => g.stats.set8(STATS_FUEL, FUEL_LOW_BAR - 1)),
    [EFFECT_LOW_FUEL]);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.stats.set8(STATS_FUEL, FUEL_LOW_BAR)), []);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.ship.set8(SHIP_HULL, HULL_LOW_BAR - 1)),
    [EFFECT_HIT, EFFECT_LOW_HULL]); // the hull dropped, so it was a hit too
  const { game, effects, listen } = setup();
  game.ship.set8(SHIP_HULL, HULL_LOW_BAR - 1);
  listen();
  effects.reset();
  listen();
  assert.deepEqual(playing(effects), [EFFECT_LOW_HULL]); // still low, and nothing new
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

test('the cursor sounds when the laser is on and it moves', () => {
  const laserOn = (g) => g.laser.set8(LASER_FLAGS, FLAG_LASER_ON);
  assert.deepEqual(after(STATE_PLAYING, (g) => { laserOn(g); g.laser.set8(LASER_X, 40); }), [EFFECT_CURSOR]);
  assert.deepEqual(after(STATE_PLAYING, (g) => g.laser.set8(LASER_X, 40)), []);
  assert.deepEqual(after(STATE_PLAYING, laserOn), []);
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
