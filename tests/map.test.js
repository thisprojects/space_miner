import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings } from '../js/game/buildings.js';
import { updateMap } from '../js/game/map.js';
import { MENU_TRAVEL, MENU_LAUNCH } from '../js/game/menu.js';
import {
  STATE_PLAYING, STATE_MENU, STATE_MAP,
} from '../js/game/state.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { BUILDINGS, MAP_DELAY } from '../js/game/constants.js';
import { Screen, WHITE, attribute } from '../js/platform/screen.js';
import { readFileSync } from 'node:fs';
import {
  drawMap, ZONE_ICONS, ZONE_NAMES, BUILDING_INKS,
} from '../js/platform/map.js';
import { drawBuildScreen } from '../js/platform/build.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';
import { GLYPHS } from '../tools/font.js';
import { BIG_ICONS, BIG_OUTLINES } from '../js/platform/icons.js';
import { OUTPUTS } from '../tools/icons.js';
import { MAX_TINTS } from '../js/platform/screen.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const SPACE = press(keys.ACTION_FIRE);
const UP = press(keys.ACTION_UP);
const DOWN = press(keys.ACTION_DOWN);
const LEFT = press(keys.ACTION_LEFT);
const RIGHT = press(keys.ACTION_RIGHT);
const NONE = press(0);

const newGame = () => new Game(new Random());
const allOpen = () => {
  const buildings = new Buildings();
  buildings.set8(s.BUILD_OPEN, 0x3f); // every zone open
  return buildings;
};
const cursor = (game) => game.buildings.u8(s.BUILD_CURSOR);
const build = (buildings, zone, building, level) => (
  buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + building, level));

test('the cursor moves along the lines and stops at the edges', () => {
  const buildings = new Buildings();
  const go = (input) => {
    for (let i = 0; i < MAP_DELAY; i++) updateMap(buildings, NONE); // wait out the last move
    updateMap(buildings, input);
    return buildings.u8(s.BUILD_CURSOR);
  };
  assert.deepEqual([go(LEFT), go(UP), go(RIGHT), go(RIGHT), go(RIGHT)], [0, 0, 1, 2, 2]);
  assert.deepEqual([go(DOWN), go(DOWN), go(RIGHT), go(LEFT), go(LEFT), go(LEFT), go(UP)],
    [5, 5, 5, 4, 3, 3, 0]);
});

test('after a move the frame waits before it moves again, and Space still works', () => {
  const buildings = new Buildings();
  buildings.set8(s.BUILD_OPEN, 0x3f); // every zone open
  const cursor = () => buildings.u8(s.BUILD_CURSOR);
  updateMap(buildings, RIGHT);
  assert.equal(cursor(), 1);
  for (let i = 0; i < MAP_DELAY; i++) {
    updateMap(buildings, RIGHT);
    assert.equal(cursor(), 1, `held at update ${i}`);
  }
  assert.equal(updateMap(buildings, SPACE), true);
  updateMap(buildings, RIGHT);
  assert.equal(cursor(), 2);
  // Pressing against an edge starts no wait.
  for (let i = 0; i < MAP_DELAY; i++) updateMap(buildings, NONE);
  updateMap(buildings, RIGHT);
  assert.equal(cursor(), 2);
  updateMap(buildings, RIGHT);
  updateMap(buildings, LEFT);
  assert.equal(cursor(), 1);
});

test('Space on the title opens the map, and the zone picked there is played', () => {
  const game = newGame();
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  game.buildings.set8(s.BUILD_OPEN, 0x3f);
  game.update(RIGHT);
  for (let i = 0; i < MAP_DELAY; i++) game.update(NONE);
  game.update(DOWN);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP, 'the zone\'s screen shows first');
  assert.equal(game.buildings.zone, 4);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_PLAYING);
  assert.equal(game.stats.u8(s.STATS_LEVEL), 1);
  assert.ok(game.stats.u16(s.STATS_REQUIRED) > 0, 'the level asks for ore');
});

test('TRAVEL moves from the mothership, keeping what is carried', () => {
  const game = newGame();
  game.update(SPACE);
  game.update(SPACE);
  game.buildings.set8(s.BUILD_OPEN, 3); // ALPHA and BETA
  game.state.set8(s.STATE_CURRENT, STATE_MENU);
  game.state.set8(s.STATE_CURSOR, MENU_LAUNCH);
  game.stats.credits = 0x000123;
  game.buildings.set16(s.BUILD_STOCK, 0x0042);
  build(game.buildings, 0, 1, 2);
  game.ship.set8(s.SHIP_HULL, 33);
  game.update(DOWN);
  game.update(DOWN);
  assert.equal(game.state.u8(s.STATE_CURSOR), MENU_TRAVEL);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  assert.equal(cursor(game), 0, 'on the current zone');
  game.update(RIGHT);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP, 'the zone\'s screen');
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MENU);
  assert.equal(game.state.u8(s.STATE_CURSOR), MENU_TRAVEL);
  assert.equal(game.buildings.zone, 1);
  assert.deepEqual([game.stats.credits, game.buildings.stock(0), game.ship.hull], [0x000123, 0x42, 33]);
  assert.equal(game.buildings.level(0, 1), 2, 'the zone left keeps its buildings');
  assert.equal(game.buildings.level(1, 1), 0);
});

// True if a cell holds these 8 bytes.
function holds(screen, column, row, bytes) {
  return bytes.every((byte, line) => screen.drawing.bitmap[(row * 8 + line) * 32 + column] === byte);
}
const lit = (screen, x, y) => (screen.drawing.bitmap[y * 32 + (x >> 3)] & (0x80 >> (x & 7))) !== 0;

test('leaving the map leaves no colour behind', () => {
  const buildings = allOpen();
  build(buildings, 0, 0, 1);
  const screen = new Screen();
  drawMap(screen, buildings);
  screen.clearPlayfield();
  assert.ok(screen.drawing.attributes.every((value) => value === attribute(WHITE)));
});

// The 4 cells of a 16x16 icon, top left, top right, bottom left, bottom right.
function holdsIcon(screen, column, row, graphics, building) {
  const cells = [[0, 0], [1, 0], [0, 1], [1, 1]];
  return cells.every(([across, down], i) => holds(screen, column + across, row + down,
    [...graphics.subarray(building * 32 + i * 8, building * 32 + i * 8 + 8)]));
}
const blank = [0, 0, 0, 0, 0, 0, 0, 0];

test('committed icon files match the generator', () => {
  for (const { path, render } of OUTPUTS) {
    const url = new URL(path, new URL('../tools/', import.meta.url));
    assert.equal(readFileSync(url, 'utf8'), render(), `${path}: run node tools/icons.js`);
  }
});

test('the icons are 16x16, and an outline is drawn with the pixels of the filled icon', () => {
  assert.equal(BIG_ICONS.length, 3 * 32);
  assert.equal(BIG_OUTLINES.length, 3 * 32);
  for (let i = 0; i < BIG_ICONS.length; i++) {
    assert.equal(BIG_OUTLINES[i] & ~BIG_ICONS[i], 0, 'no pixel outside the icon');
  }
  for (let building = 0; building < 3; building++) {
    const bytes = (graphics) => [...graphics.subarray(building * 32, building * 32 + 32)];
    assert.notDeepEqual(bytes(BIG_ICONS), bytes(BIG_OUTLINES));
    for (let other = 0; other < building; other++) {
      assert.notDeepEqual(bytes(BIG_ICONS), [...BIG_ICONS.subarray(other * 32, other * 32 + 32)]);
    }
  }
});

test('the map shows each zone\'s buildings, the lines and the frame', () => {
  const buildings = allOpen();
  build(buildings, 0, 0, 2);
  build(buildings, 5, 2, 1);
  buildings.set8(s.BUILD_CURSOR, 1);
  const screen = new Screen();
  drawMap(screen, buildings);
  const colour = (column, row) => screen.drawing.attributes[row * 32 + column];
  assert.ok(holdsIcon(screen, 1, 5, BIG_ICONS, 0), 'the shipyard of zone 1, filled');
  assert.ok(holds(screen, 8, 3, blank), 'no arrow before a game');
  buildings.set8(s.BUILD_TRAVEL, 1);
  const travel = new Screen();
  drawMap(travel, buildings);
  assert.ok(holds(travel, 8, 3, [...ZONE_ICONS.subarray(24, 32)]), 'the arrow by the zone the player is in');
  assert.ok(holdsIcon(screen, 29, 15, BIG_ICONS, 2), 'the factory of zone 6');
  assert.ok(holdsIcon(screen, 4, 5, BIG_OUTLINES, 1), 'an outline where nothing is built');
  assert.equal(colour(4, 5), attribute(WHITE), 'in the dim white');
  assert.deepEqual([colour(1, 5), colour(2, 5), colour(1, 6), colour(2, 6)],
    Array(4).fill(BUILDING_INKS[0]), 'and all 4 cells in a colour where it is');
  assert.deepEqual([colour(29, 15), colour(30, 16)], Array(2).fill(BUILDING_INKS[2]));
  assert.ok(holds(screen, 4, 8, blank), 'with no level under it');
  assert.ok(!holds(screen, 1, 8, blank), 'and a level where it is');
  assert.ok(lit(screen, 84, 48), 'the line from 1 to 2');
  assert.ok(lit(screen, 40, 88), 'the line from 1 to 4');
  assert.ok(lit(screen, 92, 40) && !lit(screen, 4, 40), 'the frame is on zone 2');
});

test('the zones are named after Greek letters, on the map and on the building screen', () => {
  const read = (screen, column, row, length) => Array.from({ length }, (_, i) => {
    const bytes = String(Array.from({ length: 8 }, (_, line) => screen.drawing.bitmap[(row * 8 + line) * 32 + column + i]));
    return Object.keys(GLYPHS).find((c) => String([...FONT.subarray((c.charCodeAt(0) - FONT_FIRST) * 8, (c.charCodeAt(0) - FONT_FIRST) * 8 + 8)]) === bytes) ?? ' ';
  }).join('');
  const buildings = allOpen();
  const screen = new Screen();
  drawMap(screen, buildings);
  assert.deepEqual([[1, 3], [12, 3], [23, 3], [1, 13], [12, 13], [23, 13]].map(([c, r], i) => read(screen, c, r, ZONE_NAMES[i].length)),
    ['ALPHA', 'BETA', 'GAMMA', 'DELTA', 'EPSILON', 'ZETA']);
  buildings.set8(s.BUILD_ZONE, 2);
  const build = new Screen();
  drawBuildScreen(build, buildings);
  assert.equal(read(build, 17, 1, 5), 'GAMMA');
});

test('each zone name has its own colour, and the arrow and levels keep the default', () => {
  const screen = new Screen();
  drawMap(screen, allOpen());
  const inkAt = (column, row) => screen.drawing.attributes[row * 32 + column];
  const names = ['ALPHA', 'BETA', 'GAMMA', 'DELTA', 'EPSILON', 'ZETA'];
  const inks = names.map((name, zone) => {
    const column = [1, 12, 23][zone % 3];
    const row = zone < 3 ? 3 : 13;
    const ink = inkAt(column, row);
    for (let i = 0; i < name.length; i++) assert.equal(inkAt(column + i, row), ink, name);
    assert.equal(inkAt(column + name.length, row), attribute(WHITE), `after ${name}`);
    return ink;
  });
  assert.equal(new Set(inks).size, 6, 'six different colours');
});

test('the map covers the status panel', () => {
  const screen = new Screen();
  screen.clearPanel();
  drawMap(screen, allOpen());
  const rows = (from, to) => screen.drawing.bitmap.subarray(from * 8 * 32, to * 8 * 32);
  assert.ok(rows(20, 22).every((byte) => byte === 0) && rows(23, 24).every((byte) => byte === 0));
  assert.ok(rows(22, 23).some((byte) => byte !== 0), 'but the keys are on row 22');
});

test('with everything built, every icon is coloured: the colour cells are enough', () => {
  const buildings = allOpen();
  for (let zone = 0; zone < 6; zone++) for (let b = 0; b < BUILDINGS; b++) build(buildings, zone, b, 1);
  const screen = new Screen();
  drawMap(screen, buildings);
  assert.equal(screen.drawing.tintCount, 72 + 30); // and the 30 letters of the names
  assert.ok(screen.drawing.tintCount <= MAX_TINTS);
  const coloured = screen.drawing.attributes.filter((value) => value !== attribute(WHITE));
  assert.equal(coloured.length, 102);
});
