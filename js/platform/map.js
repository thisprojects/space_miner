// The zone map: six zones, named after Greek letters and joined by lines, in two rows of three,
// each with its buildings and their levels. It fills the screen, status panel included. It is
// drawn whole: when it opens and when the frame moves. Each building is a
// 16x16 icon of 4 cells (js/platform/icons.js).
import { drawText, drawNumber, drawGlyph } from './text.js';
import { BIG_ICONS, BIG_OUTLINES } from './icons.js';
import { drawLine } from './line.js';
import {
  RED, GREEN, CYAN, YELLOW, MAGENTA, WHITE, BLUE, BRIGHT,
} from './screen.js';
import { BUILD_CURSOR, BUILD_TRAVEL } from '../game/structs.js';
import { ZONES, BUILDINGS, MAP_ACROSS } from '../game/constants.js';

// Our own 8x8 graphics. Each building (shipyard, fuel refinery, munitions factory) is an
// outline until it is built and filled in after. The last is the arrow for the player's zone.
export const ZONE_OUTLINES = new Uint8Array([
  0x18, 0x24, 0x24, 0x42, 0x42, 0x81, 0x99, 0xe7, // a ship
  0x08, 0x14, 0x08, 0x7e, 0x81, 0x81, 0x81, 0x7e, // a tank under a flame
  0x03, 0x03, 0x13, 0x2b, 0x4b, 0x85, 0x81, 0xff, // a works with a chimney
]);
export const ZONE_ICONS = new Uint8Array([
  0x18, 0x3c, 0x3c, 0x7e, 0x7e, 0xff, 0xff, 0xe7,
  0x08, 0x1c, 0x08, 0x7e, 0xff, 0xff, 0xff, 0x7e,
  0x03, 0x03, 0x13, 0x33, 0x73, 0xff, 0xff, 0xff,
  0x00, 0x10, 0x30, 0x7e, 0x7e, 0x30, 0x10, 0x00,
]);
// The colour of each building once built. Outlines stay the dim white of the playfield.
export const BUILDING_INKS = [CYAN | BRIGHT, YELLOW | BRIGHT, MAGENTA | BRIGHT];
const HERE_ICON = BUILDINGS << 3;

// The names of the zones, at most 7 letters.
export const ZONE_NAMES = ['ALPHA', 'BETA', 'GAMMA', 'DELTA', 'EPSILON', 'ZETA'];
// The colour of each zone's name: red, green, cyan, yellow, magenta and white, all bright.
export const ZONE_INKS = [
  RED | BRIGHT, GREEN | BRIGHT, CYAN | BRIGHT, YELLOW | BRIGHT, MAGENTA | BRIGHT, WHITE | BRIGHT,
];

// The cell of each zone's name, which is also the left of its buildings. Below it, after a blank
// row, are the buildings: 3 cells apart (each icon is 2, so there is a gap of one) and 2 rows
// tall, and after another blank row their levels.
const ZONE_COLUMNS = [1, 12, 23, 1, 12, 23];
const ZONE_ROWS = [3, 3, 3, 13, 13, 13];
const ZONE_CELLS = 8; // across: 3 icons with a cell between
const ZONE_LINES = 6; // down

// A building's graphic: its outline, or filled in and coloured once built.
export function drawBuilding(screen, column, row, building, level) {
  if (level === 0) {
    drawGlyph(screen, column, row, ZONE_OUTLINES, building << 3);
    return;
  }
  drawGlyph(screen, column, row, ZONE_ICONS, building << 3);
  screen.tintCell(column << 3, row << 3, BUILDING_INKS[building]);
}

// A building's 16x16 icon, its top left cell at column, row: its outline, or filled in and
// coloured once built.
export function drawBigBuilding(screen, column, row, building, level) {
  const graphics = level === 0 ? BIG_OUTLINES : BIG_ICONS;
  const at = building << 5;
  drawGlyph(screen, column, row, graphics, at);
  drawGlyph(screen, column + 1, row, graphics, at + 8);
  drawGlyph(screen, column, row + 1, graphics, at + 16);
  drawGlyph(screen, column + 1, row + 1, graphics, at + 24);
  if (level === 0) return;
  const x = column << 3;
  const y = row << 3;
  const ink = BUILDING_INKS[building];
  screen.tintCell(x, y, ink);
  screen.tintCell(x + 8, y, ink);
  screen.tintCell(x + 8, y + 8, ink);
  screen.tintCell(x, y + 8, ink);
}

// A zone not open yet is all in this dark blue: its name and the cells of its three icons.
export const CLOSED_INK = BLUE;

function drawZone(screen, buildings, zone) {
  const column = ZONE_COLUMNS[zone];
  const row = ZONE_ROWS[zone];
  const open = buildings.isOpen(zone);
  drawText(screen, column, row, ZONE_NAMES[zone]);
  for (let i = 0; i < ZONE_NAMES[zone].length; i++) {
    screen.tintCell((column + i) << 3, row << 3, open ? ZONE_INKS[zone] : CLOSED_INK);
  }
  if (!open) {
    for (let building = 0; building < BUILDINGS; building++) {
      for (let cell = 0; cell < 4; cell++) { // the 2 by 2 cells of an icon
        const x = column + building * 3 + (cell & 1);
        screen.tintCell(x << 3, (row + 2 + (cell >> 1)) << 3, CLOSED_INK);
      }
    }
  }
  if (buildings.u8(BUILD_TRAVEL) && zone === buildings.zone) {
    drawGlyph(screen, column + 7, row, ZONE_ICONS, HERE_ICON); // after the longest name
  }
  for (let building = 0; building < BUILDINGS; building++) {
    const level = buildings.level(zone, building);
    const at = column + building * 3;
    drawBigBuilding(screen, at, row + 2, building, level);
    if (level !== 0) drawNumber(screen, at, row + 5, level, 1);
  }
  if (buildings.complete(zone)) drawText(screen, column, row + 5, '  DONE  ');
}

// A box round the zone the cursor is on.
function drawFrame(screen, zone) {
  const left = (ZONE_COLUMNS[zone] << 3) - 4;
  const right = ((ZONE_COLUMNS[zone] + ZONE_CELLS) << 3) + 4;
  const top = (ZONE_ROWS[zone] << 3) - 4;
  const bottom = ((ZONE_ROWS[zone] + ZONE_LINES) << 3) + 4;
  drawLine(screen, left, top, right, top);
  drawLine(screen, right, top, right, bottom);
  drawLine(screen, right, bottom, left, bottom);
  drawLine(screen, left, bottom, left, top);
}

export function drawMap(screen, buildings) {
  drawText(screen, 9, 1, 'CHOOSE A ZONE');
  for (let zone = 0; zone < ZONES; zone++) {
    drawZone(screen, buildings, zone);
    const column = ZONE_COLUMNS[zone];
    const row = ZONE_ROWS[zone];
    if (zone % MAP_ACROSS !== MAP_ACROSS - 1) { // to the zone on the right
      const y = (row << 3) + 24;
      drawLine(screen, ((column + ZONE_CELLS) << 3) + 7, y, (ZONE_COLUMNS[zone + 1] << 3) - 7, y);
    }
    if (zone < MAP_ACROSS) { // to the zone below
      const x = (column << 3) + 32;
      drawLine(screen, x, ((row + ZONE_LINES) << 3) + 7, x, (ZONE_ROWS[zone + MAP_ACROSS] << 3) - 7);
    }
  }
  drawFrame(screen, buildings.u8(BUILD_CURSOR));
  drawText(screen, 4, 22, 'W A S D MOVE   SPACE GO');
}
