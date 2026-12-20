// The building screen: a table with the four ores as its columns, drawn once at the top. The
// ore in stock is its first row, and each building below has a row of what its next level takes,
// in the same columns. It is drawn above the status panel.
import { drawText, drawNumber } from './text.js';
import { drawIcon } from './panel.js';
import { drawBuilding, ZONE_NAMES, ZONE_INKS } from './map.js';
import { ORE_TYPES } from '../game/tables.js';
import { BUILDINGS, BUILDING_LEVELS, BUILD_FACTORY } from '../game/constants.js';
import { BUILD_BACK, NO_ZONE } from '../game/buildings.js';
import { BUILD_NOTICE, BUILD_PAGE } from '../game/structs.js';
import { PAGE_CODE, PAGE_WIN } from '../game/constants.js';
import { drawCodePage } from './password.js';
import { drawShopScreen, drawShopValues } from './shop.js';
import { FIGURE_SPEED, FIGURE_RANGE, FIGURE_BLAST, nextNotch } from '../game/readout.js';
import { ZONE_NEXT } from '../game/tables.js';
import { RED, GREEN, CYAN, YELLOW, BRIGHT } from './screen.js';

const NAMES = ['SHIPYARD', 'FUEL REFINERY', 'MUNITIONS'];
const ROWS = [7, 11, 15, 19]; // the buildings, then BACK; a building's costs are 2 rows below
const HEAD_ROW = 3; // the ore icons
const STOCK_ROW = 4;
const ORE_COLUMN = 13; // the first ore's 4 digits; the numbers of costs are the last 2
const ORE_CELLS = 5; // from one ore to the next
// The colour of each ore's column: its icon, its stock and its costs. At most 44 of the 48 cells
// that can be coloured.
export const ORE_INKS = [RED | BRIGHT, GREEN | BRIGHT, CYAN | BRIGHT, YELLOW | BRIGHT];

// What stays put until something is built: each building's graphic changes then.
export function drawBuildScreen(screen, buildings, password) {
  if (buildings.u8(BUILD_PAGE) === PAGE_WIN) return; // drawn by drawVictory, which needs the fleet and the zone record
  if (buildings.u8(BUILD_PAGE) === PAGE_CODE) {
    drawCodePage(screen, password);
    return;
  }
  if (buildings.u8(BUILD_PAGE) !== 0) {
    drawShopScreen(screen);
    return;
  }
  if (buildings.u8(BUILD_NOTICE) !== 0) {
    drawNotice(screen, buildings.u8(BUILD_NOTICE) - 1);
    return;
  }
  drawText(screen, 10, 1, 'BUILD');
  drawText(screen, 17, 1, ZONE_NAMES[buildings.zone]);
  for (let i = 0; i < BUILDINGS; i++) {
    drawBuilding(screen, 4, ROWS[i], i, buildings.level(buildings.zone, i));
    drawText(screen, 6, ROWS[i], NAMES[i]);
  }
  drawText(screen, 6, ROWS[BUILD_BACK], 'BACK');
  drawText(screen, 4, STOCK_ROW, 'IN STOCK');
  for (let type = 0; type < ORE_TYPES; type++) {
    drawIcon(screen, ORE_COLUMN + 2 + type * ORE_CELLS, HEAD_ROW, type);
  }
  drawText(screen, 4, 22, 'W S CHOOSE  SPACE BUILD');
  for (let type = 0; type < ORE_TYPES; type++) colourColumn(screen, type);
}

// What a zone completed opens, in place of the table: the zone, and the next on the spine.
function drawNotice(screen, zone) {
  const centred = (row, text, ink) => {
    const column = (32 - text.length) >> 1;
    drawText(screen, column, row, text);
    if (ink !== undefined) {
      for (let i = 0; i < text.length; i++) screen.tintCell((column + i) << 3, row << 3, ink);
    }
  };
  centred(7, 'ZONE COMPLETE', ZONE_INKS[zone]);
  centred(10, ZONE_NAMES[zone]);
  const next = ZONE_NEXT[zone];
  if (next === NO_ZONE) {
    centred(13, 'EVERY ZONE IS COMPLETE');
  } else {
    centred(13, `${ZONE_NAMES[next]} IS NOW OPEN`, ZONE_INKS[next]);
  }
  drawText(screen, 10, 22, 'SPACE GO ON');
}

// Colours one ore's cells: the icon, the 4 digits of stock, and the 2 of each cost.
function colourColumn(screen, type) {
  const column = ORE_COLUMN + type * ORE_CELLS;
  const ink = ORE_INKS[type];
  screen.tintCell((column + 2) << 3, HEAD_ROW << 3, ink);
  for (let cell = 0; cell < 4; cell++) screen.tintCell((column + cell) << 3, STOCK_ROW << 3, ink);
  for (let building = 0; building < BUILDINGS; building++) {
    for (let cell = 2; cell < 4; cell++) {
      screen.tintCell((column + cell) << 3, (ROWS[building] + 2) << 3, ink);
    }
  }
}

// The levels, costs, stock and arrow, which building changes: drawn every update.
// `fleet` and `stats` are for the ships page.
export function drawBuildValues(screen, buildings, cursor, fleet, stats) {
  if (buildings.u8(BUILD_PAGE) === PAGE_CODE || buildings.u8(BUILD_PAGE) === PAGE_WIN) return;
  if (buildings.u8(BUILD_PAGE) !== 0) {
    drawShopValues(screen, buildings, cursor, fleet, stats);
    return;
  }
  if (buildings.u8(BUILD_NOTICE) !== 0) return;
  for (let line = 0; line <= BUILD_BACK; line++) {
    drawText(screen, 2, ROWS[line], line === cursor ? '>' : ' ');
  }
  for (let building = 0; building < BUILDINGS; building++) {
    const level = buildings.level(buildings.zone, building);
    drawText(screen, 21, ROWS[building], 'LEVEL');
    drawNumber(screen, 27, ROWS[building], level, 1);
    if (building === BUILD_FACTORY) drawNextNotch(screen, buildings, level);
    const row = ROWS[building] + 2;
    if (level === BUILDING_LEVELS) {
      drawText(screen, 6, row, 'COMPLETE');
      continue;
    }
    drawText(screen, 6, row, 'COST');
    for (let type = 0; type < ORE_TYPES; type++) {
      drawNumber(screen, ORE_COLUMN + 2 + type * ORE_CELLS, row, buildings.cost(building, type), 2);
    }
  }
  for (let type = 0; type < ORE_TYPES; type++) {
    drawNumber(screen, ORE_COLUMN + type * ORE_CELLS, STOCK_ROW, buildings.stock(type), 4);
  }
}

// Under the munitions factory's name: what the next level adds to the rocket of every ship. Every
// third level, counting all zones, gives a notch; the others say NONE; a finished factory says nothing.
function drawNextNotch(screen, buildings, level) {
  const row = ROWS[BUILD_FACTORY] + 1;
  let text = '';
  if (level !== BUILDING_LEVELS) {
    const speed = nextNotch(buildings, FIGURE_SPEED);
    const range = nextNotch(buildings, FIGURE_RANGE);
    const blast = nextNotch(buildings, FIGURE_BLAST);
    if (speed !== 0) text = `NEXT +${speed} SPEED`;
    else if (range !== 0) text = `NEXT +${range} RANGE`;
    else if (blast !== 0) text = `NEXT +${blast} BLAST`;
    else text = 'NEXT NONE';
  }
  drawText(screen, 6, row, text.padEnd(20));
}
