// The buildings of each zone, the ore stock that pays for them, and the discounts they give.
import {
  Struct, BUILD_ZONE, BUILD_LEVELS, BUILD_STOCK, BUILD_BUILT, BUILD_OPEN, BUILD_BEATEN, BUILD_SALE, BUILD_NOTICE, BUILD_PAGE,
  BUILD_SIZE, STATE_CURSOR,
} from './structs.js';
import {
  ZONES, BUILDINGS, BUILDING_LEVELS, PAGE_WIN,
  TURRET_ARMOURED_ZONE,
} from './constants.js';
import {
  ORE_TYPES, BUILD_COSTS, PAID_POINTS, ZONE_NEXT, ZONE_SHIP,
} from './tables.js';
import { addDigits, subtractDigits } from './bcd.js';
import { ACTION_UP, ACTION_DOWN, ACTION_FIRE } from './input.js';

export const BUILD_BACK = BUILDINGS; // the line under the buildings
const STOCK_MOST = 0x9999;
export const NO_ZONE = 255; // in ZONE_NEXT: completing the last zone opens nothing

export class Buildings extends Struct {
  constructor(bytes = new Uint8Array(BUILD_SIZE), base = 0) {
    super(bytes, base);
  }

  // A new game: zone 0 (the only one open), nothing built and no ore in stock.
  reset() {
    for (let offset = 0; offset < BUILD_SIZE; offset++) this.set8(offset, 0);
    this.set8(BUILD_OPEN, 1);
  }

  // In the zones with armoured turrets nothing can be built until a level with turrets has been
  // finished there (intent/enemies/contested-zones.md).
  locked(zone = this.zone) {
    return zone >= TURRET_ARMOURED_ZONE && !((this.u8(BUILD_BEATEN) >> zone) & 1);
  }

  beat(zone = this.zone) {
    this.set8(BUILD_BEATEN, this.u8(BUILD_BEATEN) | (1 << zone));
  }

  // True if the zone has been opened by completing the one before it.
  isOpen(zone) {
    return ((this.u8(BUILD_OPEN) >> zone) & 1) !== 0;
  }

  // Called after a building went up. If that completed this zone, opens the next on the spine,
  // puts its ship on sale, and leaves a notice (zone + 1) for the building screen to show.
  // Returns true if it completed the zone.
  finishZone() {
    const { zone } = this;
    if (!this.complete(zone)) return false;
    const next = ZONE_NEXT[zone];
    if (next !== NO_ZONE) this.set8(BUILD_OPEN, this.u8(BUILD_OPEN) | (1 << next));
    this.set8(BUILD_SALE, this.u8(BUILD_SALE) | ZONE_SHIP[zone]);
    this.set8(BUILD_NOTICE, zone + 1);
    return true;
  }

  get zone() {
    return this.u8(BUILD_ZONE);
  }

  level(zone, building) {
    return this.u8(BUILD_LEVELS + (zone << 1) + zone + building); // 3 buildings to a zone
  }

  // Ore in stock, as decimal digits.
  stock(type) {
    return this.u16(BUILD_STOCK + (type << 1));
  }

  // The levels of one building, in every zone together.
  total(building) {
    let sum = 0;
    for (let zone = 0; zone < ZONES; zone++) sum += this.level(zone, building);
    return sum;
  }

  complete(zone) {
    for (let building = 0; building < BUILDINGS; building++) {
      if (this.level(zone, building) < BUILDING_LEVELS) return false;
    }
    return true;
  }

  // Of the 8 points one press buys, how many are paid for: fewer as this building is built.
  paidPoints(building) {
    return PAID_POINTS[this.total(building)];
  }

  // Every piece delivered also joins the stock, stopping at 9999. Call before the delivery
  // empties the hold.
  addStock(cargo) {
    for (let type = 0; type < ORE_TYPES; type++) {
      const sum = addDigits(this.stock(type), cargo.digits(type));
      this.set16(BUILD_STOCK + (type << 1), sum > STOCK_MOST ? STOCK_MOST : sum);
    }
  }

  // What the next level of a building here takes of one ore type, or 0 at the top level.
  cost(building, type) {
    const level = this.level(this.zone, building);
    if (level === BUILDING_LEVELS) return 0;
    const row = (building << 1) + building + level;
    return BUILD_COSTS[(row << 2) + type];
  }

  // Builds the next level of a building in this zone, if the stock covers it.
  build(building) {
    const { zone } = this;
    const level = this.level(zone, building);
    if (level === BUILDING_LEVELS) return false;
    for (let type = 0; type < ORE_TYPES; type++) {
      if (this.stock(type) < this.cost(building, type)) return false;
    }
    for (let type = 0; type < ORE_TYPES; type++) {
      this.set16(BUILD_STOCK + (type << 1),
        subtractDigits(this.stock(type), this.cost(building, type)));
    }
    this.set8(BUILD_LEVELS + (zone << 1) + zone + building, level + 1);
    return true;
  }
}

// One update of the building screen: W and S choose, Space builds. Returns true on BACK.
// BUILD_BUILT is set on the update that builds (2 if that completed the zone, 3 if the last), for its sound.
// While a notice shows, only Space does anything: it clears the notice.
export function updateBuild(buildings, state, input) {
  buildings.set8(BUILD_BUILT, 0);
  if (buildings.u8(BUILD_NOTICE) !== 0) {
    if (input.wasPressed(ACTION_FIRE)) {
      const zone = buildings.u8(BUILD_NOTICE) - 1;
      buildings.set8(BUILD_NOTICE, 0);
      if (ZONE_NEXT[zone] === NO_ZONE) buildings.set8(BUILD_PAGE, PAGE_WIN); // the last zone: the victory page follows
    }
    return false;
  }
  let cursor = state.u8(STATE_CURSOR);
  if (input.wasPressed(ACTION_UP) && cursor !== 0) cursor--;
  if (input.wasPressed(ACTION_DOWN) && cursor !== BUILD_BACK) cursor++;
  state.set8(STATE_CURSOR, cursor);
  if (!input.wasPressed(ACTION_FIRE)) return false;
  if (cursor === BUILD_BACK) return true;
  if (buildings.build(cursor)) buildings.set8(BUILD_BUILT, buildings.finishZone() ? (ZONE_NEXT[buildings.zone] === NO_ZONE ? 3 : 2) : 1);
  return false;
}
