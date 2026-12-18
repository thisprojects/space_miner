// The ships for sale: the second page of the building screen. W and S choose a line, Space buys a
// ship that is on sale, or flies one that is owned, or goes BACK. Nothing is repaired or refuelled
// by changing ship: that is the fleet's rule (`Fleet.fly`).
import { BUILD_BUILT, BUILD_SALE, STATE_CURSOR } from './structs.js';
import { SHIP_TYPES } from './constants.js';
import { SHIP_PRICES } from './tables.js';
import { subtractDigits } from './bcd.js';
import { ACTION_UP, ACTION_DOWN, ACTION_FIRE } from './input.js';
import { BUILD_SHIPYARD } from './constants.js';

export const SHOP_BACK = SHIP_TYPES; // the line under the ships

// What a ship's line says.
export const SHIP_FLYING = 0;
export const SHIP_OWNED = 1;
export const SHIP_ON_SALE = 2;
export const SHIP_LATER = 3; // its zone is not complete yet

export function shipStatus(buildings, fleet, ship) {
  if (fleet.ship === ship) return SHIP_FLYING;
  if (fleet.owns(ship)) return SHIP_OWNED;
  return (buildings.u8(BUILD_SALE) >> ship) & 1 ? SHIP_ON_SALE : SHIP_LATER;
}

// The price of a ship now, as 6 decimal digits (credits): the shipyard's levels, in every zone,
// take up to 5 sixteenths off. The Scout is not for sale.
export function shipPrice(buildings, ship) {
  const points = buildings.paidPoints(BUILD_SHIPYARD); // 8, down to 3
  const at = (((ship - 1) * 6 + (8 - points)) * 3);
  return SHIP_PRICES[at] | (SHIP_PRICES[at + 1] << 8) | (SHIP_PRICES[at + 2] << 16);
}

// One update. BUILD_BUILT is set on the update that buys, for its sound. Returns true on BACK.
export function updateShop(buildings, state, input, stats, fleet) {
  buildings.set8(BUILD_BUILT, 0);
  let cursor = state.u8(STATE_CURSOR);
  if (input.wasPressed(ACTION_UP) && cursor !== 0) cursor--;
  if (input.wasPressed(ACTION_DOWN) && cursor !== SHOP_BACK) cursor++;
  state.set8(STATE_CURSOR, cursor);
  if (!input.wasPressed(ACTION_FIRE)) return false;
  if (cursor === SHOP_BACK) return true;
  const status = shipStatus(buildings, fleet, cursor);
  if (status === SHIP_OWNED) {
    fleet.fly(cursor);
  } else if (status === SHIP_ON_SALE) {
    const price = shipPrice(buildings, cursor);
    if (stats.credits >= price) {
      stats.credits = subtractDigits(stats.credits, price);
      fleet.own(cursor);
      fleet.fly(cursor);
      buildings.set8(BUILD_BUILT, 1);
    }
  }
  return false;
}
