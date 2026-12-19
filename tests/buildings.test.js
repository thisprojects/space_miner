import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings, BUILD_BACK } from '../js/game/buildings.js';
import { Cargo } from '../js/game/ore.js';
import { buyFuel, buyRepair } from '../js/game/mothership.js';
import { MENU_BUILD, MENU_LAUNCH } from '../js/game/menu.js';
import { STATE_MENU, STATE_BUILD, STATE_PLAYING } from '../js/game/state.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { EFFECT_TABLE, PAID_POINTS } from '../js/game/tables.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import {
  BUILD_SHIPYARD, BUILD_REFINERY, BUILD_FACTORY, BUILDINGS, ZONES, EFFECT_BUY, FUEL_BAR_SHIFT,
} from '../js/game/constants.js';
import { Screen, WHITE, attribute } from '../js/platform/screen.js';
import { drawBuildScreen, drawBuildValues, ORE_INKS } from '../js/platform/build.js';
import { ZONE_ICONS, ZONE_OUTLINES, BUILDING_INKS } from '../js/platform/map.js';
import { drawMothership, drawMenuCursor } from '../js/platform/render.js';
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

const stocked = (...counts) => {
  const buildings = new Buildings();
  counts.forEach((n, type) => buildings.set16(s.BUILD_STOCK + type * 2, n));
  return buildings;
};
const stock = (buildings) => [0, 1, 2, 3].map((type) => buildings.stock(type));
const levels = (buildings, building, count) => {
  for (let i = 0; i < count; i++) {
    const zone = Math.floor(i / 3);
    buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + building, (i % 3) + 1);
  }
};

// A game at the mothership with the building line on.
function atMothership() {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  game.state.set8(s.STATE_CURRENT, STATE_MENU);
  game.state.set8(s.STATE_CURSOR, MENU_LAUNCH);
  return game;
}

test('each building favours its own ore, and each level costs more', () => {
  const buildings = new Buildings();
  const row = (building) => [0, 1, 2, 3].map((type) => buildings.cost(building, type));
  assert.deepEqual(row(BUILD_SHIPYARD), [0x06, 0x02, 0x02, 0x02]);
  assert.deepEqual(row(BUILD_REFINERY), [0x02, 0x06, 0x02, 0x02]);
  assert.deepEqual(row(BUILD_FACTORY), [0x02, 0x02, 0x06, 0x02]);
  buildings.set8(s.BUILD_LEVELS, 2);
  assert.deepEqual(row(BUILD_SHIPYARD), [0x19, 0x07, 0x07, 0x07]);
  buildings.set8(s.BUILD_LEVELS, 3);
  assert.deepEqual(row(BUILD_SHIPYARD), [0, 0, 0, 0]);
});

test('building spends exactly its cost, one level at a time, up to 3', () => {
  const buildings = stocked(0x0050, 0x0020, 0x0020, 0x0013);
  assert.ok(buildings.build(BUILD_SHIPYARD));
  assert.deepEqual(stock(buildings), [0x0044, 0x0018, 0x0018, 0x0011]);
  assert.ok(buildings.build(BUILD_SHIPYARD));
  assert.deepEqual(stock(buildings), [0x0032, 0x0014, 0x0014, 0x0007]);
  assert.ok(buildings.build(BUILD_SHIPYARD), 'just enough of the fourth ore');
  assert.deepEqual(stock(buildings), [0x0013, 0x0007, 0x0007, 0x0000]);
  assert.equal(buildings.level(0, BUILD_SHIPYARD), 3);
  assert.equal(buildings.build(BUILD_SHIPYARD), false);
});

test('too little of any one ore builds nothing and takes nothing', () => {
  for (let short = 0; short < 4; short++) {
    const counts = [6, 2, 2, 2];
    counts[short]--;
    const buildings = stocked(...counts);
    assert.equal(buildings.build(BUILD_SHIPYARD), false);
    assert.deepEqual(stock(buildings), counts);
    assert.equal(buildings.level(0, BUILD_SHIPYARD), 0);
  }
});

test('a zone is complete once all three buildings are at level 3', () => {
  const buildings = stocked(0x9999, 0x9999, 0x9999, 0x9999);
  for (let building = 0; building < BUILDINGS; building++) {
    for (let level = 0; level < 3; level++) {
      assert.equal(buildings.complete(0), false);
      assert.ok(buildings.build(building));
    }
  }
  assert.ok(buildings.complete(0));
  assert.equal(buildings.complete(1), false);
});

test('delivered ore joins the stock, which stops at 9999', () => {
  const buildings = stocked(0x0001, 0x9998, 0, 0);
  const cargo = new Cargo();
  for (let i = 0; i < 3; i++) for (let type = 0; type < 3; type++) cargo.add(type);
  buildings.addStock(cargo);
  assert.deepEqual(stock(buildings), [0x0004, 0x9999, 0x0003, 0]);
});

test('fewer of the 8 points are charged for as levels are built in all zones', () => {
  assert.equal(PAID_POINTS.length, ZONES * 3 + 1);
  assert.deepEqual([...PAID_POINTS], [8, 7, 7, 6, 6, 6, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 3, 3, 3]);
  const buildings = new Buildings();
  levels(buildings, BUILD_REFINERY, 7); // across three zones
  assert.equal(buildings.total(BUILD_REFINERY), 7);
  assert.equal(buildings.paidPoints(BUILD_REFINERY), 5);
  assert.equal(buildings.paidPoints(BUILD_SHIPYARD), 8);
});

test('a discount gives points free, after the paid ones', () => {
  const game = atMothership();
  const { ship, stats } = game;
  ship.set8(s.SHIP_HULL, 10);
  stats.credits = 0x000100;
  buyRepair(stats, ship, 5);
  assert.deepEqual([ship.hull, stats.credits], [18, 0x000095]);
  ship.set8(s.SHIP_HULL, 78); // two points short of full
  buyRepair(stats, ship, 5);
  assert.deepEqual([ship.hull, stats.credits], [80, 0x000093], 'charged for first');
  ship.set16(s.SHIP_FUEL, 160);
  buyFuel(stats, ship, 3);
  assert.deepEqual([ship.fuel, stats.credits], [160 + (8 << FUEL_BAR_SHIFT), 0x000090]);
  ship.set16(s.SHIP_FUEL, 0);
  stats.credits = 0x000002;
  buyFuel(stats, ship, 3);
  assert.equal(ship.fuel, 2 << FUEL_BAR_SHIFT, 'no free points without paying for the first');
});

test('BUILD is under LAUNCH, opens the screen, and BACK returns to it', () => {
  const game = atMothership();
  game.update(DOWN);
  assert.equal(game.state.u8(s.STATE_CURSOR), MENU_BUILD);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_BUILD);
  assert.equal(game.state.u8(s.STATE_CURSOR), 0);
  for (let i = 0; i < 5; i++) game.update(DOWN);
  assert.equal(game.state.u8(s.STATE_CURSOR), BUILD_BACK);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MENU);
  assert.equal(game.state.u8(s.STATE_CURSOR), MENU_BUILD);
  game.update(UP);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_PLAYING);
});

test('building on the screen sounds once, and a new game has nothing built', () => {
  const game = atMothership();
  game.buildings.set16(s.BUILD_STOCK, 0x0006);
  for (let type = 1; type < 4; type++) game.buildings.set16(s.BUILD_STOCK + type * 2, 2);
  const effects = new Effects();
  effects.reset();
  let asked = [];
  const listen = { request: (table, effect) => asked.push(effect) };
  game.update(DOWN);
  game.update(SPACE);
  updateEvents(game.heard, listen, EFFECT_TABLE, game);
  asked = [];
  for (const expected of [[EFFECT_BUY], []]) { // built, then too little for level 2
    game.update(SPACE);
    updateEvents(game.heard, listen, EFFECT_TABLE, game);
    assert.deepEqual(asked, expected);
    asked = [];
  }
  assert.equal(game.buildings.level(0, BUILD_SHIPYARD), 1);
  game.start();
  assert.equal(game.buildings.level(0, BUILD_SHIPYARD), 0);
});

// The text on the screen at a cell.
function read(screen, column, row, length) {
  return Array.from({ length }, (_, i) => {
    const cell = String(Array.from({ length: 8 }, (__, line) => (
      screen.drawing.bitmap[(row * 8 + line) * 32 + column + i])));
    for (let code = FONT_FIRST; code < FONT_FIRST + FONT.length / 8; code++) {
      const at = (code - FONT_FIRST) * 8;
      if (String(Array.from(FONT.subarray(at, at + 8))) === cell) return String.fromCharCode(code);
    }
    return '#';
  }).join('');
}

test('the screens show levels, costs, stock and prices', () => {
  const buildings = stocked(0x0012, 0, 0, 0);
  buildings.set8(s.BUILD_LEVELS + BUILD_REFINERY, 3);
  const screen = new Screen();
  drawBuildScreen(screen, buildings);
  drawBuildValues(screen, buildings, 0);
  assert.equal(read(screen, 6, 7, 8), 'SHIPYARD');
  const glyph = (column, row) => Array.from({ length: 8 }, (_, line) => (
    screen.drawing.bitmap[(row * 8 + line) * 32 + column]));
  const colour = (column, row) => screen.drawing.attributes[row * 32 + column];
  assert.deepEqual(glyph(4, 7), [...ZONE_OUTLINES.subarray(0, 8)], 'no shipyard yet');
  assert.deepEqual(glyph(4, 11), [...ZONE_ICONS.subarray(8, 16)], 'the refinery is built');
  assert.equal(colour(4, 11), BUILDING_INKS[1]);
  assert.equal(read(screen, 21, 7, 7), 'LEVEL 0');
  assert.equal(read(screen, 6, 9, 4), 'COST');
  assert.equal(read(screen, 15, 9, 2), '06', 'the shipyard\'s first ore, under its icon');
  assert.equal(read(screen, 30, 9, 2), '02', 'and the last');
  assert.equal(read(screen, 6, 13, 8), 'COMPLETE');
  assert.equal(read(screen, 4, 4, 8), 'IN STOCK');
  assert.equal(read(screen, 13, 4, 4), '0012');
  const ore = (type) => glyph(15 + type * 5, 3).some((byte) => byte !== 0);
  assert.deepEqual([0, 1, 2, 3].map(ore), [true, true, true, true], 'one icon over each column');
  assert.deepEqual([0, 1, 2, 3].map((type) => colour(13 + type * 5, 4)), ORE_INKS, 'each ore its colour');
  assert.equal(colour(16, 4), ORE_INKS[0], 'across all four digits of stock');
  assert.equal(colour(16, 17), ORE_INKS[0], 'and its cost in every row');
  assert.equal(colour(15, 3), ORE_INKS[0], 'and its icon');
  assert.equal(colour(8, 4), attribute(WHITE), 'but not the words');
  const blank = (column, row) => glyph(column, row).every((byte) => byte === 0);
  assert.ok(blank(12, 9) && blank(13, 9) && blank(14, 9) && blank(17, 9), 'and no icons beside the costs');
  const menu = new Screen();
  drawMothership(menu, new Game(new Random()).stats, 0, false, buildings);
  drawMenuCursor(menu, MENU_BUILD);
  assert.equal(read(menu, 8, 12, 7), '> BUILD');
  assert.equal(read(menu, 10, 14, 6), 'TRAVEL');
  assert.equal(read(menu, 10, 16, 5), 'SHIPS');
  assert.equal(read(menu, 23, 6, 3), '6CR', 'three refinery levels');
  assert.equal(read(menu, 23, 8, 3), '8CR');
});
