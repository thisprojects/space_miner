// The figures of the zone being played, and the level reached in each zone. A zone sets how fast
// its asteroids are, how big its waves, how far its ore flings and how long it lasts, what a piece
// pays, and how hard its levels can get (progression/zone-parameters.md). The figures are one row of
// ZONE_TABLE, copied here when a zone is entered; the play loop reads them from here.
import {
  Struct, ZONE_CEILING, ZONE_SPEED, ZONE_WAVE, ZONE_DELAY, ZONE_DRIFT, ZONE_LIFE, ZONE_PAY, ZONE_TURRETS,
  ZONE_FIGURES, ZONE_LEVEL, ZONE_STEP, ZONE_SIZE, STATS_LEVEL, STATS_DIFFICULTY,
} from './structs.js';
import { ZONES } from './constants.js';
import { ZONE_TABLE } from './tables.js';

export class Zone extends Struct {
  constructor(bytes = new Uint8Array(ZONE_SIZE), base = 0) {
    super(bytes, base);
  }

  // A new game: every zone at level 1, with the figures of zone 0.
  reset() {
    for (let offset = 0; offset < ZONE_SIZE; offset++) this.set8(offset, 0);
    for (let zone = 0; zone < ZONES; zone++) this.set8(ZONE_LEVEL + zone, 1);
    this.load(0);
  }

  // Makes `zone` the zone played: copies its figures.
  load(zone) {
    const row = (zone << 3) + (zone << 1) + zone; // zone * ZONE_FIGURES (11), as shifts
    for (let i = 0; i < ZONE_FIGURES; i++) this.set8(i, ZONE_TABLE[row + i]);
  }

  get ceiling() { return this.u8(ZONE_CEILING); }

  get speed() { return this.u8(ZONE_SPEED); }

  get wave() { return this.u8(ZONE_WAVE); }

  get delay() { return this.u8(ZONE_DELAY); }

  get drift() { return this.u8(ZONE_DRIFT); }

  get life() { return this.u8(ZONE_LIFE); }

  get pay() { return this.u8(ZONE_PAY); }

  get turrets() { return this.u8(ZONE_TURRETS); }

  // Enters `zone`: its figures, and the level and difficulty reached there go to the stats.
  // Decimal level digits are kept as they are, so nothing is converted.
  enter(zone, stats) {
    this.load(zone);
    stats.set8(STATS_LEVEL, this.u8(ZONE_LEVEL + zone));
    stats.set8(STATS_DIFFICULTY, this.u8(ZONE_STEP + zone));
  }

  // Keeps the level and difficulty reached in `zone`.
  save(zone, stats) {
    this.set8(ZONE_LEVEL + zone, stats.u8(STATS_LEVEL));
    this.set8(ZONE_STEP + zone, stats.u8(STATS_DIFFICULTY));
  }
}
