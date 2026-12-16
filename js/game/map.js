// The zone map's cursor: W, A, S and D move along the lines of two rows of three zones.
import { BUILD_CURSOR } from './structs.js';
import { ZONES, MAP_ACROSS } from './constants.js';
import { ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE } from './input.js';

// One update. `buildings` holds the cursor. Returns true when its zone is picked.
export function updateMap(buildings, input) {
  let cursor = buildings.u8(BUILD_CURSOR);
  if (input.wasPressed(ACTION_LEFT) && cursor !== 0 && cursor !== MAP_ACROSS) cursor--;
  if (input.wasPressed(ACTION_RIGHT) && cursor !== MAP_ACROSS - 1 && cursor !== ZONES - 1) cursor++;
  if (input.wasPressed(ACTION_UP) && cursor >= MAP_ACROSS) cursor -= MAP_ACROSS;
  if (input.wasPressed(ACTION_DOWN) && cursor < MAP_ACROSS) cursor += MAP_ACROSS;
  buildings.set8(BUILD_CURSOR, cursor);
  return input.wasPressed(ACTION_FIRE);
}
