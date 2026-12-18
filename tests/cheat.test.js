// ?cheat=1: what a new game starts with, and nothing else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cheatFromQuery, applyCheat } from '../js/platform/cheat.js';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { shipStatus, shipPrice, SHIP_ON_SALE, SHIP_LATER } from '../js/game/shop.js';
import { SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER, SHIP_SCOUT } from '../js/game/constants.js';
import * as s from '../js/game/structs.js';

test('only ?cheat=1 turns it on', () => {
  assert.equal(cheatFromQuery('?cheat=1'), true);
  assert.equal(cheatFromQuery('?seed=5&cheat=1'), true);
  for (const query of ['', '?cheat', '?cheat=0', '?cheat=2', '?cheat=true', '?seed=1']) {
    assert.equal(cheatFromQuery(query), false, query);
  }
});

test('a new game under it has every zone open, the ships on sale, credits and stock', () => {
  const game = new Game(new Random());
  applyCheat(game);
  assert.equal(game.buildings.u8(s.BUILD_OPEN), 0x3f);
  assert.equal(game.stats.credits, 0x999999);
  for (let type = 0; type < 4; type++) assert.equal(game.buildings.u16(s.BUILD_STOCK + type * 2), 0x9999);
  const status = (ship) => shipStatus(game.buildings, game.fleet, ship);
  assert.deepEqual([SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map(status), [SHIP_ON_SALE, SHIP_ON_SALE, SHIP_ON_SALE]);
  assert.ok(game.stats.credits >= shipPrice(game.buildings, SHIP_FIGHTER));
});

test('nothing else changes: no ships owned, nothing built, level one', () => {
  const plain = new Game(new Random());
  const cheat = new Game(new Random());
  applyCheat(cheat);
  assert.equal(cheat.fleet.u8(s.FLEET_OWNED), 1 << SHIP_SCOUT);
  assert.deepEqual(Array.from(cheat.buildings.bytes.subarray(s.BUILD_LEVELS, s.BUILD_LEVELS + 18)),
    new Array(18).fill(0));
  assert.equal(cheat.state.current, plain.state.current);
  assert.deepEqual(cheat.stats.bytes.subarray(0, s.STATS_CREDITS), plain.stats.bytes.subarray(0, s.STATS_CREDITS));
  assert.equal(shipStatus(plain.buildings, plain.fleet, SHIP_TANK), SHIP_LATER);
});
