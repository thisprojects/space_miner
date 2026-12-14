// The targeting laser. While it is on, the direction keys move a cursor, and wherever the
// cursor is left is the mark that rockets fly to.
import {
  Struct, LASER_FLAGS, LASER_X, LASER_Y, LASER_SIZE, FLAG_LASER_ON, FLAG_LASER_MARKED,
} from './structs.js';
import {
  PLAYFIELD_HEIGHT, ANGLE_STEPS, LASER_SPEED, LASER_START_SHIFT,
} from './constants.js';
import {
  ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_LASER,
} from './input.js';
import { SIN_TABLE } from './tables.js';

const QUARTER_TURN = ANGLE_STEPS >> 2;
const shiftDown = (value, shift) => (value < 0 ? -(-value >> shift) : value >> shift);

// Keeps a y that is less than one playfield height outside the playfield on it.
function wrapY(y) {
  if (y < 0) return y + PLAYFIELD_HEIGHT;
  if (y >= PLAYFIELD_HEIGHT) return y - PLAYFIELD_HEIGHT;
  return y;
}

export class Laser extends Struct {
  constructor(bytes = new Uint8Array(LASER_SIZE), base = 0) {
    super(bytes, base);
  }

  get on() {
    return (this.u8(LASER_FLAGS) & FLAG_LASER_ON) !== 0;
  }

  get marked() {
    return (this.u8(LASER_FLAGS) & FLAG_LASER_MARKED) !== 0;
  }

  get x() {
    return this.u8(LASER_X);
  }

  get y() {
    return this.u8(LASER_Y);
  }

  update(input, ship) {
    if (input.wasPressed(ACTION_LASER)) this.toggle(ship);
    if (!this.on) return;
    let { x, y } = this;
    if (input.isHeld(ACTION_LEFT)) x -= LASER_SPEED;
    if (input.isHeld(ACTION_RIGHT)) x += LASER_SPEED;
    if (input.isHeld(ACTION_UP)) y -= LASER_SPEED;
    if (input.isHeld(ACTION_DOWN)) y += LASER_SPEED;
    this.set8(LASER_X, x); // wraps as a byte
    this.set8(LASER_Y, wrapY(y));
  }

  // The first time, the cursor appears ahead of the ship. After that it stays where it was.
  toggle(ship) {
    if (!this.marked) {
      const { angle } = ship;
      this.set8(LASER_X, ship.x + shiftDown(SIN_TABLE[angle], LASER_START_SHIFT));
      const up = SIN_TABLE[(angle + QUARTER_TURN) & (ANGLE_STEPS - 1)];
      this.set8(LASER_Y, wrapY(ship.y - shiftDown(up, LASER_START_SHIFT)));
    }
    this.set8(LASER_FLAGS, (this.u8(LASER_FLAGS) ^ FLAG_LASER_ON) | FLAG_LASER_MARKED);
  }
}
