// The tough asteroids' cycle. In a zone with a time (TOUGH_AFTER), the asteroids turn tough
// after that many seconds of play: rockets cannot break them, only the Tank's plough can. The
// next wave is tough, once the normal asteroids on the screen are broken; when that wave is
// cleared, normal waves come again and the time starts over.
import {
  Struct, TOUGH_ARMED, TOUGH_TICKS, TOUGH_SECONDS, TOUGH_ALERT, TOUGH_PLINK, TOUGH_SIZE,
} from './structs.js';
import { UPDATE_HZ } from './constants.js';
import { TOUGH_AFTER } from './tables.js';

export const TOUGH_OFF = 0; // normal asteroids, the time counting (if the zone has one)
export const TOUGH_NEXT = 1; // the next wave is tough
export const TOUGH_OUT = 2; // the tough wave has been sent

export class Tough extends Struct {
  constructor(bytes = new Uint8Array(TOUGH_SIZE), base = 0) {
    super(bytes, base);
  }

  // A new game, level or zone: not armed, and the time at nothing.
  reset() {
    for (let offset = 0; offset < TOUGH_SIZE; offset++) this.set8(offset, 0);
  }

  get state() {
    return this.u8(TOUGH_ARMED);
  }
}

// One update of play in `zone`. Counts the seconds, and returns true on the update that arms
// (TOUGH_ALERT is 1 for that update, for the sound; TOUGH_PLINK is cleared for this update's blasts).
export function updateTough(tough, zone) {
  tough.set8(TOUGH_ALERT, 0);
  tough.set8(TOUGH_PLINK, 0);
  const after = TOUGH_AFTER[zone];
  if (tough.state !== TOUGH_OFF || after === 0) return false;
  const ticks = tough.u8(TOUGH_TICKS) + 1;
  if (ticks !== UPDATE_HZ) {
    tough.set8(TOUGH_TICKS, ticks);
    return false;
  }
  tough.set8(TOUGH_TICKS, 0);
  const seconds = tough.u8(TOUGH_SECONDS) + 1;
  tough.set8(TOUGH_SECONDS, seconds);
  if (seconds !== after) return false;
  tough.set8(TOUGH_ARMED, TOUGH_NEXT);
  tough.set8(TOUGH_ALERT, 1);
  return true;
}
