// The choices on the mothership screen. W and S move between them and Space picks one.
import { STATE_CURSOR } from './structs.js';
import { BUILD_REFINERY, BUILD_SHIPYARD } from './constants.js';
import { ACTION_UP, ACTION_DOWN, ACTION_FIRE } from './input.js';
import { buyFuel, buyRepair } from './mothership.js';

export const MENU_FUEL = 0;
export const MENU_REPAIR = 1;
export const MENU_LAUNCH = 2;
export const MENU_BUILD = 3; // under launch
export const MENU_TRAVEL = 4;

// Returns true when launch is picked. `last` is the lowest line there is, and `buildings`, if
// given, makes fuel and repairs cheaper. Picking BUILD or TRAVEL is left to the caller.
export function updateMenu(state, input, stats, ship, last = MENU_LAUNCH, buildings = null) {
  let cursor = state.u8(STATE_CURSOR);
  if (input.wasPressed(ACTION_UP) && cursor !== MENU_FUEL) cursor--;
  if (input.wasPressed(ACTION_DOWN) && cursor !== last) cursor++;
  state.set8(STATE_CURSOR, cursor);
  if (!input.wasPressed(ACTION_FIRE)) return false;
  if (cursor === MENU_FUEL) buyFuel(stats, ship, buildings?.paidPoints(BUILD_REFINERY));
  if (cursor === MENU_REPAIR) buyRepair(stats, ship, buildings?.paidPoints(BUILD_SHIPYARD));
  return cursor === MENU_LAUNCH;
}
