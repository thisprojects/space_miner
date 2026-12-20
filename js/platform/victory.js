// The victory page (intent/progression/victory.md): after the notice of the last zone completed. YOU WIN in that zone's colour,
// a picture in lines, the ships owned and the levels reached, and a word that play goes on. It fills the screen, panel included
// (the building screen's page 4: the caller clears the panel first).
import { drawText, drawNumber } from './text.js';
import { drawLine } from './line.js';
import { ZONE_INKS } from './map.js';
import { VICTORY_PICTURE, ZONE_NEXT } from '../game/tables.js';
import { FLEET_OWNED, ZONE_LEVEL } from '../game/structs.js';
import { ZONES, SHIP_TYPES } from '../game/constants.js';
import { addDigits } from '../game/bcd.js';
import { NO_ZONE } from '../game/buildings.js';

export const WIN_PICTURE_X = 32;
export const WIN_PICTURE_Y = 24;
export const WIN_LINES = [
  'THE ZONES STAY OPEN.',
  'KEEP MINING FOR ORE AND CREDITS.',
];

// The last zone on the spine, whose colour YOU WIN takes.
export function lastZone() {
  for (let zone = 0; zone < ZONES; zone++) if (ZONE_NEXT[zone] === NO_ZONE) return zone;
  return 0;
}

// How many ships are owned (of SHIP_TYPES): the bits of FLEET_OWNED, counted.
export function shipsOwned(fleet) {
  let count = 0;
  for (let ship = 0; ship < SHIP_TYPES; ship++) count += (fleet.u8(FLEET_OWNED) >> ship) & 1;
  return count;
}

// The levels reached in all the zones added up, as decimal digits (`zone` is the Zone record).
export function levelsReached(zone) {
  let total = 0;
  for (let i = 0; i < ZONES; i++) total = addDigits(total, zone.u8(ZONE_LEVEL + i));
  return total;
}

export function drawVictory(screen, fleet, zone) {
  const centred = (row, text, ink) => {
    const column = (32 - text.length) >> 1;
    drawText(screen, column, row, text);
    if (ink !== undefined) {
      for (let i = 0; i < text.length; i++) screen.tintCell((column + i) << 3, row << 3, ink);
    }
  };
  centred(1, 'YOU WIN', ZONE_INKS[lastZone()]);
  const lines = VICTORY_PICTURE[0];
  for (let i = 0; i < lines; i++) {
    const at = 1 + i * 4;
    drawLine(screen, WIN_PICTURE_X + VICTORY_PICTURE[at], WIN_PICTURE_Y + VICTORY_PICTURE[at + 1],
      WIN_PICTURE_X + VICTORY_PICTURE[at + 2], WIN_PICTURE_Y + VICTORY_PICTURE[at + 3]);
  }
  drawText(screen, 9, 14, 'SHIPS OWNED');
  drawNumber(screen, 21, 14, shipsOwned(fleet), 1);
  drawText(screen, 22, 14, 'OF 4');
  drawText(screen, 9, 15, 'LEVELS REACHED');
  drawNumber(screen, 24, 15, levelsReached(zone), 3);
  WIN_LINES.forEach((text, i) => centred(17 + i, text));
  drawText(screen, 10, 22, 'SPACE GO ON');
}
