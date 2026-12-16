// The ore countdown screen: it fills all 24 rows, so the status panel is hidden while it shows.
import { ORE_SHAPE, ORE_DOTS, ORE_TYPES } from '../game/tables.js';
import { drawText, drawNumber } from './text.js';

const ORE_ROW = 7; // the first type's, the others every second row below
const BONUS_ROW = 16;
const TOTAL_ROW = 18;
const ICON_COLUMN = 7;
const COUNT_COLUMN = 11;
const CREDITS_COLUMN = 19;

// An ore type's dots in one cell, as the panel shows it.
function drawIcon(screen, column, row, type) {
  const first = type << 4; // type * ORE_DOTS * 2
  for (let i = first; i < first + (ORE_DOTS << 1); i += 2) {
    screen.plot((column << 3) + 3 + ORE_SHAPE[i], (row << 3) + 3 + ORE_SHAPE[i + 1]);
  }
}

// What stays put.
export function drawTallyScreen(screen) {
  drawText(screen, 9, 3, 'ORE DELIVERED');
  drawText(screen, 12, 5, 'ORE'); // over the counts and the credits, to their right edges
  drawText(screen, 18, 5, 'CREDITS');
  for (let type = 0; type < ORE_TYPES; type++) {
    drawIcon(screen, ICON_COLUMN, ORE_ROW + (type << 1), type);
  }
  drawText(screen, ICON_COLUMN, BONUS_ROW, 'BONUS');
  drawText(screen, ICON_COLUMN, TOTAL_ROW, 'TOTAL');
  drawText(screen, 13, 22, 'SPACE');
}

export function drawTallyNumbers(screen, tally) {
  for (let type = 0; type < ORE_TYPES; type++) {
    const row = ORE_ROW + (type << 1);
    drawNumber(screen, COUNT_COLUMN, row, tally.count(type), 4);
    drawNumber(screen, CREDITS_COLUMN, row, tally.credits(type), 6);
  }
  drawNumber(screen, CREDITS_COLUMN, BONUS_ROW, tally.bonus, 6);
  drawNumber(screen, CREDITS_COLUMN, TOTAL_ROW, tally.total, 6);
}
