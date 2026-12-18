// The ships for sale: prices, buying, flying, and the screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings, updateBuild } from '../js/game/buildings.js';
import { Fleet } from '../js/game/shiptype.js';
import { State, STATE_BUILD, STATE_MENU } from '../js/game/state.js';
import {
  updateShop, shipPrice, shipStatus, SHOP_BACK, SHIP_FLYING, SHIP_OWNED, SHIP_ON_SALE, SHIP_LATER,
} from '../js/game/shop.js';
import { MENU_LAUNCH, MENU_SHIPS, MENU_BUILD } from '../js/game/menu.js';
import { PAID_POINTS } from '../js/game/tables.js';
import { SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER, SHIP_SCOUT, BUILD_SHIPYARD } from '../js/game/constants.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { Stats } from '../js/game/stats.js';
import { Screen } from '../js/platform/screen.js';
import { drawBuildScreen, drawBuildValues } from '../js/platform/build.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const NOTHING = press(0);
const SPACE = press(keys.ACTION_FIRE);
const UP = press(keys.ACTION_UP);
const DOWN = press(keys.ACTION_DOWN);

// A shop with every ship on sale (or `sale`), and `credits` (as decimal digits) to spend.
function shop(credits, sale = 0b1110) {
  const buildings = new Buildings();
  buildings.reset();
  buildings.set8(s.BUILD_SALE, sale);
  buildings.set8(s.BUILD_PAGE, 1);
  const fleet = new Fleet();
  fleet.reset();
  const stats = new Stats();
  stats.reset();
  stats.credits = credits;
  const state = new State();
  state.set8(s.STATE_CURSOR, 0);
  return {
    buildings, fleet, stats, state,
    press: (input) => updateShop(buildings, state, input, stats, fleet),
    on: (ship) => state.set8(s.STATE_CURSOR, ship),
  };
}

test('prices: the table, less a sixteenth for each point the shipyard takes off', () => {
  const { buildings } = shop(0);
  assert.deepEqual([SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER].map((ship) => shipPrice(buildings, ship)),
    [0x500, 0x1200, 0x2500]);
  for (let levels = 0; levels <= 18; levels++) {
    const points = PAID_POINTS[levels];
    for (const [ship, price] of [[SHIP_HAULER, 500], [SHIP_TANK, 1200], [SHIP_FIGHTER, 2500]]) {
      const b = new Buildings();
      b.reset();
      for (let zone = 0; zone < 6; zone++) {
        const here = Math.min(3, Math.max(0, levels - zone * 3));
        b.set8(s.BUILD_LEVELS + zone * 3 + BUILD_SHIPYARD, here);
      }
      const want = Math.round(price - (price * (8 - points)) / 16);
      assert.equal(shipPrice(b, ship).toString(16).replace(/^0+/, '') || '0', String(want), `levels ${levels}`);
    }
  }
});

test('what each line says', () => {
  const { buildings, fleet } = shop(0, 0b0010);
  assert.deepEqual([0, 1, 2, 3].map((ship) => shipStatus(buildings, fleet, ship)),
    [SHIP_FLYING, SHIP_ON_SALE, SHIP_LATER, SHIP_LATER]);
  fleet.own(SHIP_HAULER);
  assert.equal(shipStatus(buildings, fleet, SHIP_HAULER), SHIP_OWNED);
  fleet.own(SHIP_FIGHTER); // owned, even if its sale bit were not set
  fleet.fly(SHIP_FIGHTER);
  assert.deepEqual([0, 1, 2, 3].map((ship) => shipStatus(buildings, fleet, ship)),
    [SHIP_OWNED, SHIP_OWNED, SHIP_LATER, SHIP_FLYING]);
});

test('buying takes the price once, and the ship is owned and flown', () => {
  const t = shop(0x000700);
  t.on(SHIP_HAULER);
  assert.equal(t.press(SPACE), false);
  assert.equal(t.stats.credits, 0x000200);
  assert.equal(t.buildings.u8(s.BUILD_BUILT), 1, 'for the buy sound');
  assert.deepEqual([t.fleet.owns(SHIP_HAULER), t.fleet.ship], [true, SHIP_HAULER]);
  t.press(SPACE); // now owned and flown: nothing more is taken
  assert.equal(t.stats.credits, 0x000200);
  assert.equal(t.buildings.u8(s.BUILD_BUILT), 0);
});

test('nothing is bought without enough credits, or before its zone is complete', () => {
  const poor = shop(0x000499);
  poor.on(SHIP_HAULER);
  poor.press(SPACE);
  assert.deepEqual([poor.stats.credits, poor.fleet.owns(SHIP_HAULER)], [0x000499, false]);
  const exact = shop(0x000500);
  exact.on(SHIP_HAULER);
  exact.press(SPACE);
  assert.deepEqual([exact.stats.credits, exact.fleet.owns(SHIP_HAULER)], [0, true]);
  const early = shop(0x999999, 0);
  for (const ship of [SHIP_HAULER, SHIP_TANK, SHIP_FIGHTER]) {
    early.on(ship);
    early.press(SPACE);
  }
  assert.deepEqual([early.stats.credits, early.fleet.u8(s.FLEET_OWNED)], [0x999999, 1]);
});

test('an owned ship is flown for nothing, and the Scout can be flown again', () => {
  const t = shop(0x002000);
  t.on(SHIP_TANK);
  t.press(SPACE);
  t.on(SHIP_SCOUT);
  t.press(SPACE);
  assert.equal(t.fleet.ship, SHIP_SCOUT);
  t.on(SHIP_TANK);
  t.press(SPACE);
  assert.equal(t.fleet.ship, SHIP_TANK);
  assert.equal(t.stats.credits, 0x000800, 'only the one purchase was paid for');
});

test('W and S move between the lines and stop at the ends; BACK leaves', () => {
  const t = shop(0);
  const at = () => t.state.u8(s.STATE_CURSOR);
  t.press(UP);
  assert.equal(at(), 0);
  for (let i = 0; i < 7; i++) t.press(DOWN);
  assert.equal(at(), SHOP_BACK);
  assert.equal(t.press(NOTHING), false);
  assert.equal(t.press(SPACE), true);
});

test('from the mothership: SHIPS opens the page and BACK returns to the line', () => {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE);
  game.state.set8(s.STATE_CURRENT, STATE_MENU);
  game.state.set8(s.STATE_CURSOR, MENU_SHIPS);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_BUILD);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 1);
  assert.equal(game.state.u8(s.STATE_CURSOR), SHIP_SCOUT, 'on the ship flown');
  game.state.set8(s.STATE_CURSOR, SHOP_BACK);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MENU);
  assert.equal(game.state.u8(s.STATE_CURSOR), MENU_SHIPS);
  game.state.set8(s.STATE_CURSOR, MENU_BUILD);
  game.update(SPACE);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 0, 'BUILD is the buildings again');
  assert.equal(MENU_LAUNCH < MENU_SHIPS, true);
});

test('completing ALPHA puts the Hauler on sale, in the shop', () => {
  const buildings = new Buildings();
  buildings.reset();
  for (let b = 0; b < 3; b++) buildings.set8(s.BUILD_LEVELS + b, 3);
  buildings.set8(s.BUILD_LEVELS + 2, 2);
  for (let type = 0; type < 4; type++) buildings.set16(s.BUILD_STOCK + type * 2, 0x9999);
  const state = new State();
  state.set8(s.STATE_CURSOR, 2);
  updateBuild(buildings, state, SPACE);
  const fleet = new Fleet();
  fleet.reset();
  assert.equal(shipStatus(buildings, fleet, SHIP_HAULER), SHIP_ON_SALE);
  assert.equal(shipStatus(buildings, fleet, SHIP_TANK), SHIP_LATER);
});

// The screen.
const text = (screen, column, row, string) => [...string].every((ch, i) => {
  for (let line = 0; line < 8; line++) {
    const want = FONT[(ch.charCodeAt(0) - FONT_FIRST) * 8 + line];
    if (screen.drawing.bitmap[(row * 8 + line) * 32 + column + i] !== want) return false;
  }
  return true;
});

test('the screen: names, outlines, credits, what each says, and the arrow', () => {
  const t = shop(0x001234, 0b0110);
  t.fleet.own(SHIP_TANK);
  t.fleet.fly(SHIP_TANK);
  const screen = new Screen();
  screen.clearPanel();
  drawBuildScreen(screen, t.buildings);
  drawBuildValues(screen, t.buildings, 1, t.fleet, t.stats);
  assert.ok(text(screen, 13, 1, 'SHIPS'));
  assert.ok(text(screen, 17, 3, '001234'));
  ['SCOUT', 'HAULER', 'TANK', 'FIGHTER'].forEach((name, i) => assert.ok(text(screen, 7, [6, 9, 12, 15][i], name), name));
  assert.ok(text(screen, 18, 6, 'OWNED  '), 'the Scout');
  assert.ok(text(screen, 18, 9, '0500 CR'), 'the Hauler is on sale');
  assert.ok(text(screen, 18, 12, 'FLYING '), 'the Tank');
  assert.ok(text(screen, 18, 15, 'LATER  '), 'the Fighter');
  assert.ok(text(screen, 2, 9, '>') && text(screen, 2, 6, ' '));
  assert.ok(text(screen, 7, 19, 'BACK'));
  const lit = (row) => screen.drawing.bitmap.subarray(row * 8 * 32, (row + 1) * 8 * 32)
    .some((byte, i) => (i & 31) >= 4 && (i & 31) <= 5 && byte !== 0);
  assert.deepEqual([6, 9, 12, 15].map(lit), [true, true, true, true], 'an outline at each line');
  const panel = screen.drawing.bitmap.subarray(23 * 8 * 32, 24 * 8 * 32);
  assert.ok(panel.every((byte) => byte === 0), 'it covers the status panel');
});
