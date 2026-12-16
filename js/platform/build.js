// The building screen: each building of this zone with its level and what the next one takes,
// and the ore in stock. It is drawn above the status panel.
import { drawText, drawNumber } from './text.js';
import { drawIcon } from './panel.js';
import { drawBuilding } from './map.js';
import { ORE_TYPES } from '../game/tables.js';
import { BUILDINGS, BUILDING_LEVELS } from '../game/constants.js';
import { BUILD_BACK } from '../game/buildings.js';

const NAMES = ['SHIPYARD', 'FUEL REFINERY', 'MUNITIONS'];
const ROWS = [4, 7, 10, 13]; // the buildings, then BACK
const STOCK_ROW = 16;
const ORE_COLUMN = 4; // the first ore's icon; each takes 7 cells
const ORE_CELLS = 7;

// What stays put until something is built: each building's graphic changes then.
export function drawBuildScreen(screen, buildings) {
  drawText(screen, 10, 1, 'BUILD  ZONE');
  drawNumber(screen, 22, 1, buildings.zone + 1, 1);
  for (let i = 0; i < BUILDINGS; i++) {
    drawBuilding(screen, 4, ROWS[i], i, buildings.level(buildings.zone, i));
    drawText(screen, 6, ROWS[i], NAMES[i]);
  }
  drawText(screen, 6, ROWS[BUILD_BACK], 'BACK');
  drawText(screen, 4, STOCK_ROW - 1, 'ORE IN STOCK');
  for (let type = 0; type < ORE_TYPES; type++) {
    drawIcon(screen, ORE_COLUMN + type * ORE_CELLS, STOCK_ROW, type);
  }
  drawText(screen, 4, 18, 'W S CHOOSE  SPACE BUILD');
}

// The levels, costs, stock and arrow, which building changes: drawn every update.
export function drawBuildValues(screen, buildings, cursor) {
  for (let line = 0; line <= BUILD_BACK; line++) {
    drawText(screen, 2, ROWS[line], line === cursor ? '>' : ' ');
  }
  for (let building = 0; building < BUILDINGS; building++) {
    const level = buildings.level(buildings.zone, building);
    drawText(screen, 21, ROWS[building], 'LEVEL');
    drawNumber(screen, 27, ROWS[building], level, 1);
    const row = ROWS[building] + 1;
    if (level === BUILDING_LEVELS) {
      drawText(screen, ORE_COLUMN, row, 'COMPLETE                   ');
      continue;
    }
    for (let type = 0; type < ORE_TYPES; type++) {
      const column = ORE_COLUMN + type * ORE_CELLS;
      drawIcon(screen, column, row, type);
      drawNumber(screen, column + 1, row, buildings.cost(building, type), 2);
    }
  }
  for (let type = 0; type < ORE_TYPES; type++) {
    drawNumber(screen, ORE_COLUMN + 1 + type * ORE_CELLS, STOCK_ROW, buildings.stock(type), 4);
  }
}
