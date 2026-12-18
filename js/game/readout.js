// What a ship's rocket is, and what the munitions factory has added to it, for the screens
// (weapons/rocket-readout.md). Figures come from the same tables the game fires from: the ship's
// row of SHIP_TYPE_TABLE, the notches of MUNITIONS_STEPS for the levels built, and the same caps as
// Fleet, so what is shown is what is fired. The notches are read from the buildings, not from the
// fleet, which takes them only at launch.
import { FLEET_TURN, FLEET_SPEED, FLEET_RANGE, FLEET_BLAST } from './structs.js';
import { SHIP_TYPE_SIZE, ROCKET_SPEED_MAX, ROCKET_RANGE_MAX, BLAST_SIZE_MAX, BUILD_FACTORY } from './constants.js';
import { SHIP_TYPE_TABLE, MUNITIONS_STEPS, BLAST_RADII } from './tables.js';

export const FIGURE_SPEED = 0;
export const FIGURE_RANGE = 1;
export const FIGURE_BLAST = 2;

const FIELDS = [FLEET_SPEED, FLEET_RANGE, FLEET_BLAST];
const CAPS = [ROCKET_SPEED_MAX, ROCKET_RANGE_MAX, BLAST_SIZE_MAX];

// The ship's own figure: speed in pixels an update, range in pixels, or blast size.
export function rocketBase(ship, figure) {
  return SHIP_TYPE_TABLE[ship * SHIP_TYPE_SIZE + FIELDS[figure] - FLEET_TURN];
}

// The figure with the factory's notches, capped.
export function rocketTotal(buildings, ship, figure) {
  const levels = buildings.total(BUILD_FACTORY);
  const total = rocketBase(ship, figure) + MUNITIONS_STEPS[(levels << 1) + levels + figure];
  return total > CAPS[figure] ? CAPS[figure] : total;
}

// What the factory has added, after the cap. Blast is a size: see `blastRadius` for pixels.
export function rocketAdded(buildings, ship, figure) {
  return rocketTotal(buildings, ship, figure) - rocketBase(ship, figure);
}

export function blastRadius(size) {
  return BLAST_RADII[size];
}

// What the next munitions level adds to the figure, or 0. Levels of the factory in all zones.
// Only every third level gives a notch; 18 is the last.
export function nextNotch(buildings, figure) {
  const levels = buildings.total(BUILD_FACTORY);
  const at = (levels << 1) + levels;
  const next = at + 3;
  if (next >= MUNITIONS_STEPS.length) return 0;
  return MUNITIONS_STEPS[next + figure] - MUNITIONS_STEPS[at + figure];
}
