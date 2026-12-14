// Handing over the ore at the mothership, and what it pays.
import { STATS_TRIPS } from './structs.js';
import { CREDITS_PER_ORE, MISSION_BONUS } from './constants.js';
import { ORE_TYPES } from './tables.js';
import { deliver, levelComplete } from './level.js';
import { addDigits, nextDigits } from './bcd.js';

// Delivers everything carried, paying for every piece, needed or not. The bonus is for
// finishing the whole level on the first trip back. Returns true if it was paid.
export function deliverCargo(stats, cargo) {
  const first = stats.u8(STATS_TRIPS) === 0;
  for (let type = 0; type < ORE_TYPES; type++) {
    // One piece at a time, so there is no multiply. The count is at most 9999.
    for (let paid = 0; paid !== cargo.digits(type); paid = nextDigits(paid)) {
      deliver(stats, type);
      stats.credits = addDigits(stats.credits, CREDITS_PER_ORE);
    }
  }
  cargo.clear();
  const bonus = first && levelComplete(stats);
  if (bonus) stats.credits = addDigits(stats.credits, MISSION_BONUS);
  stats.set8(STATS_TRIPS, 1);
  return bonus;
}
