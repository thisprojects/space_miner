// The values the status panel shows. The features that own them will change them: until
// then they stay as reset() leaves them.
import { Struct, STATS_LEVEL, STATS_FUEL, STATS_HULL, STATS_SIZE } from './structs.js';
import { BAR_STEPS } from './constants.js';

export class Stats extends Struct {
  constructor(bytes = new Uint8Array(STATS_SIZE), base = 0) {
    super(bytes, base);
  }

  // A new game: level 1, full tank and hull, and nothing earned.
  reset() {
    for (let offset = 0; offset < STATS_SIZE; offset++) this.set8(offset, 0);
    this.set8(STATS_LEVEL, 0x01);
    this.set8(STATS_FUEL, BAR_STEPS);
    this.set8(STATS_HULL, BAR_STEPS);
  }
}
