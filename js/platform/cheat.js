// Browser only: ?cheat=1 starts each new game with every zone open, every ship on sale and
// plenty of credits and ore, to test the buildings and the shop without playing for hours.
import {
  BUILD_OPEN, BUILD_SALE, BUILD_STOCK, BUILD_BEATEN,
} from '../game/structs.js';
import { ORE_TYPES } from '../game/tables.js';

export const cheatFromQuery = (query) => new URLSearchParams(query).get('cheat') === '1';

// Call it on the update a new game starts.
export function applyCheat(game) {
  game.buildings.set8(BUILD_OPEN, 0x3f); // six zones
  game.buildings.set8(BUILD_SALE, 0x0e); // Hauler, Tank and Fighter
  game.buildings.set8(BUILD_BEATEN, 0x38); // BUILD open in the zones with armoured turrets
  game.stats.credits = 0x999999;
  for (let type = 0; type < ORE_TYPES; type++) game.buildings.set16(BUILD_STOCK + (type << 1), 0x9999);
}
