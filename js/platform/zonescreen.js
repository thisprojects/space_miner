// A zone's screen, shown when the player picks it on the map (intent/zones/zone-screens.md): its name in its colour, a
// picture in lines, what to do there and what is new. It fills the screen, status panel included. The map's page
// BUILD_PAGE = PAGE_ZONE shows it in place of the map; Space goes on.
import { drawText } from './text.js';
import { drawLine } from './line.js';
import { ZONE_NAMES, ZONE_INKS } from './map.js';
import { ZONE_PICTURES } from '../game/tables.js';
import { TURRET_ARMOURED_ZONE } from '../game/constants.js';

export const PICTURE_X = 32; // where the picture's box starts
export const PICTURE_Y = 24;
export const PICTURE_BYTES = 161; // a count, then 40 lines of 4 bytes
export const TEXT_COLUMN = 2;
export const TEXT_WIDTH = 28; // characters in a line

// The same in every zone.
export const OBJECTIVE = ['BUILD ALL THREE BUILDINGS', 'AT LEVEL 3 TO COMPLETE', 'THIS ZONE.'];
// A zone already complete.
export const COMPLETE = ['ALL BUILT AT LEVEL 3.', 'FARM IT FOR ORE AND CREDITS.', ''];
// What each zone does that the ones before did not, by zone number (ALPHA BETA GAMMA DELTA EPSILON ZETA): what its
// row of ZONE_TABLE and the tough asteroids really do.
export const NEW_HERE = [
  ['SLOW ROCKS: LEARN THE', 'ROCKETS.'],
  ['ORE IS FLUNG FAR AND FADES', 'SOON: THE HAULER SUITS IT.'],
  ['FAST ROCKS, NO QUIET MOMENT.', 'TOUGH ONES: FLY THE TANK.'],
  ['FAST ROCKS, ORE FLUNG FAR.', 'TRIPLE PAY.'],
  ['FAST ROCKS, SMALL AND MANY.', 'TRIPLE PAY.'],
  ['A NORMAL SKY, DOUBLE PAY.', ''],
];

// The turrets of a zone, under what is new: the zones from TURRET_ARMOURED_ZONE need them destroyed.
export const TURRET_LINES = ['TURRETS FROM LEVEL 3.', 'KILL ARMOURED TURRETS: LV 1+'];

// Draws the screen of `buildings.zone`. The panel is cleared by the caller.
export function drawZoneScreen(screen, buildings) {
  const { zone } = buildings;
  const name = ZONE_NAMES[zone];
  const column = (32 - name.length) >> 1;
  drawText(screen, column, 1, name);
  for (let i = 0; i < name.length; i++) screen.tintCell((column + i) << 3, 8, ZONE_INKS[zone]);
  const at = zone * PICTURE_BYTES;
  for (let line = 0; line < ZONE_PICTURES[at]; line++) {
    const [x0, y0, x1, y1] = ZONE_PICTURES.subarray(at + 1 + line * 4, at + 5 + line * 4);
    drawLine(screen, PICTURE_X + x0, PICTURE_Y + y0, PICTURE_X + x1, PICTURE_Y + y1);
  }
  const done = buildings.complete(zone);
  drawText(screen, TEXT_COLUMN, 13, done ? 'COMPLETE' : 'OBJECTIVE');
  (done ? COMPLETE : OBJECTIVE).forEach((text, i) => drawText(screen, TEXT_COLUMN, 14 + i, text));
  drawText(screen, TEXT_COLUMN, 18, 'NEW HERE');
  NEW_HERE[zone].forEach((text, i) => drawText(screen, TEXT_COLUMN, 19 + i, text));
  drawText(screen, TEXT_COLUMN, 21, TURRET_LINES[zone < TURRET_ARMOURED_ZONE ? 0 : 1]);
  drawText(screen, 12, 22, 'SPACE GO');
}
