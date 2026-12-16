// The zone map: six zones joined by lines, in two rows of three, each with its buildings and
// their levels. It is drawn whole: when it opens and when the frame moves.
import { drawText, drawNumber, drawGlyph } from './text.js';
import { drawLine } from './line.js';
import { CYAN, YELLOW, MAGENTA, BRIGHT } from './screen.js';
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

// The cell of each zone's number. Its buildings are below, 2 cells apart, then their levels.
const ZONE_COLUMNS = [5, 15, 25, 5, 15, 25];
const ZONE_ROWS = [4, 4, 4, 11, 11, 11];

// A building's graphic: its outline, or filled in and coloured once built.
export function drawBuilding(screen, column, row, building, level) {
  if (level === 0) {
    drawGlyph(screen, column, row, ZONE_OUTLINES, building << 3);
    return;
  }
  drawGlyph(screen, column, row, ZONE_ICONS, building << 3);
  screen.tintCell(column << 3, row << 3, BUILDING_INKS[building]);
}

function drawZone(screen, buildings, zone) {
  const column = ZONE_COLUMNS[zone];
  const row = ZONE_ROWS[zone];
  drawNumber(screen, column, row, zone + 1, 1);
  if (buildings.u8(BUILD_TRAVEL) && zone === buildings.zone) {
    drawGlyph(screen, column + 1, row, ZONE_ICONS, HERE_ICON);
  }
  for (let building = 0; building < BUILDINGS; building++) {
    const level = buildings.level(zone, building);
    const at = column - 2 + (building << 1);
    drawBuilding(screen, at, row + 1, building, level);
    if (level !== 0) drawNumber(screen, at, row + 2, level, 1);
  }
  if (buildings.complete(zone)) drawText(screen, column - 2, row + 2, 'DONE ');
}

// A box round the zone the cursor is on.
function drawFrame(screen, zone) {
  const left = ((ZONE_COLUMNS[zone] - 2) << 3) - 3;
  const right = ((ZONE_COLUMNS[zone] + 3) << 3) + 2;
  const top = (ZONE_ROWS[zone] << 3) - 3;
  const bottom = ((ZONE_ROWS[zone] + 3) << 3) + 1;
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
      const y = (row << 3) + 3;
      drawLine(screen, ((column + 3) << 3) + 4, y, ((ZONE_COLUMNS[zone + 1] - 2) << 3) - 5, y);
    }
    if (zone < MAP_ACROSS) { // to the zone below
      const x = (column << 3) + 3;
      drawLine(screen, x, ((row + 3) << 3) + 3, x, (ZONE_ROWS[zone + MAP_ACROSS] << 3) - 5);
    }
  }
  drawFrame(screen, buildings.u8(BUILD_CURSOR));
  drawText(screen, 4, 17, 'W A S D MOVE   SPACE GO');
}
