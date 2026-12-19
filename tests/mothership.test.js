import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { deliverCargo } from '../js/game/mothership.js';
import { addDigits } from '../js/game/bcd.js';
import {
  STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY,
} from '../js/game/state.js';
import { Random } from '../js/game/random.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { RETURN_SECONDS, UPDATE_HZ, HULL_MAX } from '../js/game/constants.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const NOTHING = press(0);
const SPACE = press(keys.ACTION_FIRE);
const M = press(keys.ACTION_MOTHERSHIP);
const COUNTDOWN = RETURN_SECONDS * UPDATE_HZ;

// A game in play with no asteroids in the way, asking for 2 of each type.
function setUp() {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  game.asteroids.clear();
  for (let type = 0; type < 4; type++) game.stats.set16(s.STATS_REQUIRED + type * 2, 2);
  return game;
}
const collect = (game, each) => {
  for (let type = 0; type < 4; type++) for (let i = 0; i < each; i++) game.cargo.add(type);
};
function goHome(game) {
  game.update(M);
  for (let i = 0; i < COUNTDOWN; i++) {
    game.asteroids.clear();
    game.update(NOTHING);
  }
  if (game.state.current === STATE_TALLY) { // with ore aboard, past the countdown
    game.update(SPACE);
    game.update(SPACE);
  }
  assert.equal(game.state.current, STATE_MENU);
}

test('every piece pays, and the first full load earns the bonus', () => {
  const game = setUp();
  collect(game, 3); // one more of each than needed
  assert.equal(deliverCargo(game.stats, game.cargo), true);
  assert.equal(game.stats.credits, 0x000220);
  assert.equal(game.stats.u16(s.STATS_DELIVERED), 3);
  assert.equal(game.cargo.digits(0), 0);
});

test('a part load pays no bonus, then or when the level is finished', () => {
  const game = setUp();
  collect(game, 1);
  assert.equal(deliverCargo(game.stats, game.cargo), false);
  collect(game, 1);
  assert.equal(deliverCargo(game.stats, game.cargo), false);
  assert.equal(game.stats.credits, 0x000080);
});

test('an empty return pays nothing and uses up the first trip', () => {
  const game = setUp();
  assert.equal(deliverCargo(game.stats, game.cargo), false);
  collect(game, 2);
  assert.equal(deliverCargo(game.stats, game.cargo), false);
});

test('credits are decimal digits and stop at 999999', () => {
  assert.equal(addDigits(0x000990, 0x0010), 0x001000);
  assert.equal(addDigits(0x099999, 0x0001), 0x100000);
  assert.equal(addDigits(0x999990, 0x0100), 0x999999);
});

test('the countdown takes its seconds and the controls do nothing', () => {
  const game = setUp();
  game.update(M);
  assert.equal(game.state.current, STATE_RETURNING);
  const all = press(keys.ACTION_UP | keys.ACTION_RIGHT | keys.ACTION_FIRE | keys.ACTION_LASER);
  for (let i = 1; i < COUNTDOWN; i++) {
    game.asteroids.clear();
    game.update(all);
  }
  assert.equal(game.state.current, STATE_RETURNING);
  assert.equal(game.stats.u8(s.STATS_COUNTDOWN), 1);
  assert.deepEqual([game.ship.angle, game.ship.thrusting, game.laser.on], [0, false, false]);
  assert.equal(game.rockets.activeCount(), 0);
  game.update(NOTHING);
  assert.equal(game.state.current, STATE_MENU);
});

test('destruction during the countdown ends the game and loses the ore', () => {
  const game = setUp();
  collect(game, 2);
  game.update(M);
  game.ship.damage(HULL_MAX);
  game.cargo.clear(); // as the damage that destroys it does
  for (let i = 0; i < COUNTDOWN; i++) game.update(NOTHING);
  assert.equal(game.state.current, STATE_OVER);
  assert.equal(game.stats.u8(s.STATS_COUNTDOWN), 0);
  assert.equal(game.stats.credits, 0);
});

test('an unfinished level continues with its progress, fuel and hull', () => {
  const game = setUp();
  collect(game, 1);
  game.ship.damage(20);
  game.ship.set16(s.SHIP_FUEL, 500);
  goHome(game);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_PLAYING);
  assert.deepEqual([game.stats.u8(s.STATS_LEVEL), game.stats.u16(s.STATS_DELIVERED)], [1, 1]);
  assert.deepEqual([game.ship.hull, game.ship.fuel, game.ship.x], [HULL_MAX - 20, 500, 128]);
  assert.equal(game.asteroids.activeCount(), 2);
});

test('delivering the last of the ore leads to the next level', () => {
  const game = setUp();
  collect(game, 2);
  goHome(game);
  assert.equal(game.bonusPaid, true);
  game.update(SPACE);
  assert.deepEqual([game.stats.u8(s.STATS_LEVEL), game.stats.u16(s.STATS_DELIVERED)], [2, 0]);
  assert.equal(game.stats.credits, 0x000180, 'credits are kept');
});
