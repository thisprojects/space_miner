// The ships for sale: the second page of the building screen. Each ship has its outline, name and
// what it says: FLYING, OWNED, its price when it is on sale, or LATER. It covers the status panel.
import { drawText, drawNumber } from './text.js';
import { drawShape } from './line.js';
import { SHIP_OUTLINES } from '../game/tables.js';
import { SHIP_TYPES, ANGLE_STEPS } from '../game/constants.js';
import {
  SHOP_BACK, SHIP_FLYING, SHIP_OWNED, SHIP_ON_SALE, shipStatus, shipPrice,
} from '../game/shop.js';

export const SHIP_NAMES = ['SCOUT', 'HAULER', 'TANK', 'FIGHTER'];
const ROWS = [6, 9, 12, 15, 19]; // the ships, then BACK
const OUTLINE_X = 40; // where each outline is centred
const NAME_COLUMN = 7;
const STATUS_COLUMN = 18;
const VERTICES = 5; // the points of an outline, the last being the nose again

// What stays put.
export function drawShopScreen(screen) {
  drawText(screen, 13, 1, 'SHIPS');
  drawText(screen, 9, 3, 'CREDITS');
  for (let ship = 0; ship < SHIP_TYPES; ship++) {
    drawText(screen, NAME_COLUMN, ROWS[ship], SHIP_NAMES[ship]);
    // The outline pointing up: the first of the 32 angles of this ship.
    drawShape(screen, OUTLINE_X, (ROWS[ship] << 3) + 4, SHIP_OUTLINES, ship * ANGLE_STEPS * VERTICES, VERTICES);
  }
  drawText(screen, NAME_COLUMN, ROWS[SHOP_BACK], 'BACK');
  drawText(screen, 4, 22, 'W S CHOOSE  SPACE BUY OR FLY');
}

// The credits, the arrow and what each ship says: drawn every update.
export function drawShopValues(screen, buildings, cursor, fleet, stats) {
  drawNumber(screen, 17, 3, stats.credits, 6);
  for (let line = 0; line <= SHOP_BACK; line++) {
    drawText(screen, 2, ROWS[line], line === cursor ? '>' : ' ');
  }
  for (let ship = 0; ship < SHIP_TYPES; ship++) {
    const status = shipStatus(buildings, fleet, ship);
    if (status === SHIP_ON_SALE) {
      drawNumber(screen, STATUS_COLUMN, ROWS[ship], shipPrice(buildings, ship), 4);
      drawText(screen, STATUS_COLUMN + 4, ROWS[ship], ' CR');
    } else {
      const words = { [SHIP_FLYING]: 'FLYING', [SHIP_OWNED]: 'OWNED' }[status] ?? 'LATER';
      drawText(screen, STATUS_COLUMN, ROWS[ship], words.padEnd(7));
    }
  }
}
