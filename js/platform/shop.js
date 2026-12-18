// The ships for sale: the second page of the building screen. Each ship has its outline, name and
// what it says: FLYING, OWNED, its price when it is on sale, or LATER. It covers the status panel.
import { drawText, drawNumber } from './text.js';
import { drawShape } from './line.js';
import { SHIP_OUTLINES, SHIP_SHAPE_VERTICES } from '../game/tables.js';
import { SHIP_TYPES, ANGLE_STEPS } from '../game/constants.js';
import { FIGURE_SPEED, FIGURE_RANGE, FIGURE_BLAST, rocketBase, rocketAdded, blastRadius } from '../game/readout.js';
import {
  SHOP_BACK, SHIP_FLYING, SHIP_OWNED, SHIP_ON_SALE, shipStatus, shipPrice,
} from '../game/shop.js';

export const SHIP_NAMES = ['SCOUT', 'HAULER', 'TANK', 'FIGHTER'];
const ROWS = [6, 9, 12, 15, 19]; // the ships, then BACK
const OUTLINE_X = 40; // where each outline is centred
const NAME_COLUMN = 7;
const STATUS_COLUMN = 18;
const READOUT_ROW = 17; // under the ships, with a clear row above BACK
const VERTICES = SHIP_SHAPE_VERTICES; // the points of an outline, the last being the nose again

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
  drawReadout(screen, buildings, cursor === SHOP_BACK ? fleet.ship : cursor);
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

// A figure and what the factory added to it: `4+2`, or `4` when nothing was added. Returns where the
// text ends.
function drawFigure(screen, column, row, base, added) {
  const text = added === 0 ? `${base}` : `${base}+${added}`;
  drawText(screen, column, row, text);
  return column + text.length;
}

// The rocket the ship at the arrow would fire: speed, range and blast radius, each with what the
// munitions factory has added. On BACK it is the ship flown.
function drawReadout(screen, buildings, ship) {
  drawText(screen, 2, READOUT_ROW, ' '.repeat(28));
  drawText(screen, 2, READOUT_ROW, 'SPD');
  let at = 6;
  at = drawFigure(screen, at, READOUT_ROW, rocketBase(ship, FIGURE_SPEED), rocketAdded(buildings, ship, FIGURE_SPEED));
  drawText(screen, at + 1, READOUT_ROW, 'RNG');
  at = drawFigure(screen, at + 5, READOUT_ROW, rocketBase(ship, FIGURE_RANGE), rocketAdded(buildings, ship, FIGURE_RANGE));
  drawText(screen, at + 1, READOUT_ROW, 'BLAST');
  const size = rocketBase(ship, FIGURE_BLAST);
  const added = rocketAdded(buildings, ship, FIGURE_BLAST);
  drawFigure(screen, at + 7, READOUT_ROW, blastRadius(size), blastRadius(size + added) - blastRadius(size));
}
