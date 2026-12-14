// Moves a record by its velocity and wraps it at the playfield edges.
import { MOVE_X, MOVE_Y, MOVE_DX, MOVE_DY } from './structs.js';
import { PLAYFIELD_HEIGHT } from './constants.js';

const Y_LIMIT = PLAYFIELD_HEIGHT << 8;

export function move(record) {
  // x wraps at 256 pixels by itself, as a 16-bit value.
  record.set16(MOVE_X, record.u16(MOVE_X) + record.s16(MOVE_DX));
  let y = record.u16(MOVE_Y) + record.s16(MOVE_DY);
  if (y < 0) y += Y_LIMIT;
  if (y >= Y_LIMIT) y -= Y_LIMIT;
  record.set16(MOVE_Y, y);
}

// A signed shift that rounds towards zero, so both directions are treated alike.
export const shiftDown = (value, shift) => (value < 0 ? -(-value >> shift) : value >> shift);
