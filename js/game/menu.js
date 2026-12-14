// The choices on the mothership screen. W and S move between them and Space picks one.
import { STATE_CURSOR } from './structs.js';
import { ACTION_UP, ACTION_DOWN, ACTION_FIRE } from './input.js';
import { buyFuel, buyRepair } from './mothership.js';

export const MENU_FUEL = 0;
export const MENU_REPAIR = 1;
export const MENU_LAUNCH = 2;

// Returns true when launch is picked.
export function updateMenu(state, input, stats, ship) {
  let cursor = state.u8(STATE_CURSOR);
  if (input.wasPressed(ACTION_UP) && cursor !== MENU_FUEL) cursor--;
  if (input.wasPressed(ACTION_DOWN) && cursor !== MENU_LAUNCH) cursor++;
  state.set8(STATE_CURSOR, cursor);
  if (!input.wasPressed(ACTION_FIRE)) return false;
  if (cursor === MENU_FUEL) buyFuel(stats, ship);
  if (cursor === MENU_REPAIR) buyRepair(stats, ship);
  return cursor === MENU_LAUNCH;
}
