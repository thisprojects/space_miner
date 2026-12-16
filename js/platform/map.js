// The zone map: six zones joined by lines, in two rows of three, each with the buildings it has
// and their levels. It is drawn whole: when it opens and when the frame moves.
import { drawText, drawNumber, drawGlyph } from './text.js';
import { drawLine } from './line.js';
import { BUILD_CURSOR, BUILD_TRAVEL } from '../game/structs.js';
import { ZONES, BUILDINGS, MAP_ACROSS } from '../game/constants.js';

// Our own 8x8 graphics: shipyard (a ship in its cradle), fuel refinery, munitions factory, and
// the arrow for the zone the player is in.
export const ZONE_ICONS = new Uint8Array([
  0x18, 0x3c, 0x7e, 0x18, 0x18, 0x81, 0xc3, 0xff,
  0x08, 0x1c, 0x08, 0x3e, 0x22, 0x3e, 0x22, 0x7f,
  0x03, 0x03, 0x13, 0x33, 0x73, 0xff, 0xdb, 0xff,
  0x00, 0x10, 0x30, 0x7e, 0x7e, 0x30, 0x10, 0x00,
]);

const HERE_ICON = BUILDINGS << 3;

// The cell of each zone's number. Its buildings are below, 2 cells apart, then their levels.
const ZONE_COLUMNS = [5, 15, 25, 5, 15, 25];
const ZONE_ROWS = [4, 4, 4, 11, 11, 11];

function drawZone(screen, buildings, zone) {
  const column = ZONE_COLUMNS[zone];
  const row = ZONE_ROWS[zone];
  drawNumber(screen, column, row, zone + 1, 1);
  if (buildings.u8(BUILD_TRAVEL) && zone === buildings.zone) {
    drawGlyph(screen, column + 1, row, ZONE_ICONS, HERE_ICON);
  }
  for (let building = 0; building < BUILDINGS; building++) {
    const level = buildings.level(zone, building);
    if (level === 0) continue;
    const at = column - 2 + (building << 1);
    drawGlyph(screen, at, row + 1, ZONE_ICONS, building << 3);
    drawNumber(screen, at, row + 2, level, 1);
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
