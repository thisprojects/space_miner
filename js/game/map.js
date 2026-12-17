// The zone map's cursor: W, A, S and D move along the lines of two rows of three zones. After a
// move the frame waits MAP_DELAY updates before it can move again, so that the ping of each move
// can be heard and the frame cannot race across the map.
import { BUILD_CURSOR, BUILD_DELAY } from './structs.js';
import { ZONES, MAP_ACROSS, MAP_DELAY } from './constants.js';
import { ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE } from './input.js';

// One update. `buildings` holds the cursor. Returns true when its zone is picked: Space on a zone
// that is not open yet does nothing.
export function updateMap(buildings, input) {
  const delay = buildings.u8(BUILD_DELAY);
  if (delay !== 0) {
    buildings.set8(BUILD_DELAY, delay - 1);
  } else {
    const was = buildings.u8(BUILD_CURSOR);
    let cursor = was;
    if (input.wasPressed(ACTION_LEFT) && cursor !== 0 && cursor !== MAP_ACROSS) cursor--;
    if (input.wasPressed(ACTION_RIGHT) && cursor !== MAP_ACROSS - 1 && cursor !== ZONES - 1) cursor++;
    if (input.wasPressed(ACTION_UP) && cursor >= MAP_ACROSS) cursor -= MAP_ACROSS;
    if (input.wasPressed(ACTION_DOWN) && cursor < MAP_ACROSS) cursor += MAP_ACROSS;
    buildings.set8(BUILD_CURSOR, cursor);
    if (cursor !== was) buildings.set8(BUILD_DELAY, MAP_DELAY);
  }
  return input.wasPressed(ACTION_FIRE) && buildings.isOpen(buildings.u8(BUILD_CURSOR));
}
