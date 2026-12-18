// Handing over the ore at the mothership, and what it pays.
import { STATS_TRIPS, SHIP_FUEL, SHIP_HULL } from './structs.js';
import {
  CREDITS_PER_ORE, MISSION_BONUS, FUEL_PRICE, REPAIR_PRICE, BUY_STEPS, FREE_FUEL, FUEL_MAX,
  FUEL_BAR_SHIFT, HULL_MAX, BAR_STEPS,
} from './constants.js';
import { ORE_TYPES } from './tables.js';
import { deliver, levelComplete } from './level.js';
import { addDigits, subtractDigits, nextDigits } from './bcd.js';

// Delivers everything carried, paying for every piece, needed or not: `pay` times the usual (the
// zone's). The bonus is for
// finishing the whole level on the first trip back. Returns true if it was paid.
export function deliverCargo(stats, cargo, pay = 1) {
  const first = stats.u8(STATS_TRIPS) === 0;
  for (let type = 0; type < ORE_TYPES; type++) {
    // One piece at a time, so there is no multiply. The count is at most 9999.
    for (let paid = 0; paid !== cargo.digits(type); paid = nextDigits(paid)) {
      deliver(stats, type);
      for (let times = 0; times < pay; times++) stats.credits = addDigits(stats.credits, CREDITS_PER_ORE);
    }
  }
  cargo.clear();
  const bonus = first && levelComplete(stats);
  if (bonus) stats.credits = addDigits(stats.credits, MISSION_BONUS);
  stats.set8(STATS_TRIPS, 1);
  return bonus;
}

export function giveFreeFuel(ship) {
  if (ship.fuel < FREE_FUEL) ship.set16(SHIP_FUEL, FREE_FUEL);
}

// Takes the price if it can be paid.
function pay(stats, price) {
  if (stats.credits < price) return false;
  stats.credits = subtractDigits(stats.credits, price);
  return true;
}

// Up to BUY_STEPS steps of the fuel bar, stopping when the tank shows full or the money
// runs out. Only the first `paid` of them are charged for: the buildings' discount.
export function buyFuel(stats, ship, paid = BUY_STEPS) {
  for (let i = 0; i < BUY_STEPS; i++) {
    if (ship.fuelBar >= BAR_STEPS || (i < paid && !pay(stats, FUEL_PRICE))) return;
    const fuel = ship.fuel + (1 << FUEL_BAR_SHIFT);
    // A step that makes the bar show full fills the tank, so full means full.
    ship.set16(SHIP_FUEL, fuel <= FUEL_MAX - (1 << FUEL_BAR_SHIFT) ? fuel : FUEL_MAX);
  }
}

// The same for the hull, a point at a time.
export function buyRepair(stats, ship, paid = BUY_STEPS) {
  for (let i = 0; i < BUY_STEPS; i++) {
    if (ship.hull >= HULL_MAX || (i < paid && !pay(stats, REPAIR_PRICE))) return;
    ship.set8(SHIP_HULL, ship.hull + 1);
  }
}
