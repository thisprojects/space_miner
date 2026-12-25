// Which screen the game is on, and the only changes allowed between them.
import { Struct, STATE_CURRENT, STATE_TIMER, STATE_SIZE } from './structs.js';

export const STATE_TITLE = 0;
export const STATE_PLAYING = 1;
export const STATE_RETURNING = 2; // counting down to the mothership
export const STATE_MENU = 3; // at the mothership
export const STATE_OVER = 4;
export const STATE_TALLY = 5; // the ore countdown, on the way to the mothership
export const STATE_BUILD = 6; // the building screen, from the mothership
export const STATE_MAP = 7; // the zone map, at the start and from the mothership
export const STATE_COUNT = 8; // a mask is a byte: a ninth state would need 16 bits

// For each state, a mask of the states it can change to.
const ALLOWED = new Uint8Array([
  (1 << STATE_PLAYING) | (1 << STATE_MAP),
  (1 << STATE_RETURNING) | (1 << STATE_OVER),
  (1 << STATE_MENU) | (1 << STATE_TALLY) | (1 << STATE_OVER),
  (1 << STATE_PLAYING) | (1 << STATE_BUILD) | (1 << STATE_MAP),
  (1 << STATE_TITLE) | (1 << STATE_MAP), // game over: the title, or CONTINUE to the map
  1 << STATE_MENU,
  1 << STATE_MENU,
  (1 << STATE_PLAYING) | (1 << STATE_MENU),
]);

export class State extends Struct {
  constructor(bytes = new Uint8Array(STATE_SIZE), base = 0) {
    super(bytes, base);
  }

  get current() {
    return this.u8(STATE_CURRENT);
  }

  // Returns false, changing nothing, if the change is not allowed.
  change(to) {
    if (!(ALLOWED[this.current] & (1 << to))) return false;
    this.set8(STATE_CURRENT, to);
    this.set8(STATE_TIMER, 0);
    return true;
  }

  // Counts one update, and returns true once `length` of them have passed.
  wait(length) {
    const passed = (this.u8(STATE_TIMER) + 1) & 0xff; // 8 bits, as on the target
    this.set8(STATE_TIMER, passed);
    return passed >= length;
  }
}
