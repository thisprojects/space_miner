import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { buyFuel, buyRepair, giveFreeFuel } from '../js/game/mothership.js';
import {
  MENU_FUEL, MENU_REPAIR, MENU_LAUNCH, MENU_SHIPS,
} from '../js/game/menu.js';
import { subtractDigits } from '../js/game/bcd.js';
import { STATE_MENU, STATE_PLAYING } from '../js/game/state.js';
import { Random } from '../js/game/random.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { FUEL_MAX, FREE_FUEL, HULL_MAX } from '../js/game/constants.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const SPACE = press(keys.ACTION_FIRE);
const UP = press(keys.ACTION_UP);
const DOWN = press(keys.ACTION_DOWN);

// A game docked with the given credits (as digits), fuel and hull.
function docked(credits, fuel = 0, hull = HULL_MAX) {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  game.startReturn();
  game.dock();
  game.stats.credits = credits;
  game.ship.set16(s.SHIP_FUEL, fuel);
  game.ship.set8(s.SHIP_HULL, hull);
  return game;
}
const cursor = (game) => game.state.u8(s.STATE_CURSOR);

test('the arrow starts on launch, moves with W and S and stops at the ends', () => {
  const game = docked(0);
  assert.equal(cursor(game), MENU_LAUNCH);
  game.update(DOWN);
  game.update(DOWN);
  game.update(DOWN);
  assert.equal(cursor(game), MENU_SHIPS, 'the lowest line');
  game.update(UP);
  game.update(UP);
  game.update(UP);
  game.update(UP);
  assert.equal(cursor(game), MENU_REPAIR);
  game.update(UP);
  game.update(UP);
  assert.equal(cursor(game), MENU_FUEL);
});

test('space buys a tenth of a bar, and only launch leaves', () => {
  const game = docked(0x000100, 320, 40);
  game.update(UP);
  game.update(SPACE);
  assert.deepEqual([game.ship.hull, game.stats.credits], [48, 0x000092]);
  game.update(UP);
  game.update(SPACE);
  assert.deepEqual([game.ship.fuel, game.stats.credits], [320 + 8 * 16, 0x000084]);
  assert.equal(game.stats.u8(s.STATS_FUEL), game.ship.fuelBar);
  assert.equal(game.state.current, STATE_MENU);
  game.update(DOWN);
  game.update(DOWN);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_PLAYING);
  assert.deepEqual([game.ship.hull, game.ship.fuel], [48, 448]);
});

test('credits never go below zero, and buy what they can', () => {
  const game = docked(0x000003, 0, 40);
  buyRepair(game.stats, game.ship);
  assert.deepEqual([game.ship.hull, game.stats.credits], [43, 0]);
  buyFuel(game.stats, game.ship);
  assert.deepEqual([game.ship.fuel, game.stats.credits], [0, 0]);
});

test('nothing is charged beyond full', () => {
  const game = docked(0x000500, FUEL_MAX - 20, HULL_MAX - 2);
  buyFuel(game.stats, game.ship);
  buyRepair(game.stats, game.ship);
  assert.deepEqual([game.ship.fuel, game.ship.hull], [FUEL_MAX, HULL_MAX]);
  assert.equal(game.stats.credits, 0x000497); // one step of fuel, two of hull
  buyFuel(game.stats, game.ship);
  buyRepair(game.stats, game.ship);
  assert.equal(game.stats.credits, 0x000497);
});

test('a low tank is topped up for nothing, however often, and no higher', () => {
  const game = docked(0, 10);
  giveFreeFuel(game.ship);
  giveFreeFuel(game.ship);
  assert.equal(game.ship.fuel, FREE_FUEL);
  game.ship.set16(s.SHIP_FUEL, 900);
  giveFreeFuel(game.ship);
  assert.equal(game.ship.fuel, 900);
});

test('docking gives the free fuel and reports what was paid', () => {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  game.ship.set16(s.SHIP_FUEL, 0);
  game.stats.credits = 0x000050;
  game.cargo.add(0);
  game.cargo.add(3);
  game.startReturn();
  game.dock();
  assert.deepEqual([game.ship.fuel, game.paid, game.stats.credits], [FREE_FUEL, 0x20, 0x70]);
});

test('subtracting borrows between decimal digits', () => {
  assert.equal(subtractDigits(0x001000, 0x0001), 0x000999);
  assert.equal(subtractDigits(0x100000, 0x099999), 0x000001);
});
