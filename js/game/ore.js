// Loose ore: released from broken quarters, drifting until it is destroyed or times out.
import {
  Struct, ORE_X, ORE_Y, ORE_DX, ORE_DY, ORE_TYPE, ORE_TIMER, ORE_SIZE, CARGO_COUNTS,
  CARGO_SIZE,
} from './structs.js';
import {
  MAX_ORE, ANGLE_STEPS, PLAYFIELD_HEIGHT, ORE_LIFETIME, ORE_DRIFT_SHIFT, ORE_COLLECT_RADIUS,
} from './constants.js';
import { SIN_TABLE, QUARTER_CENTRE, ORE_TYPES } from './tables.js';
import { Pool } from './pool.js';
import { move, shiftDown } from './motion.js';
import { inBlast, near } from './collision.js';
import { nextDigits, subtractDigits } from './bcd.js';

const ANGLE_MASK = ANGLE_STEPS - 1;
const QUARTER_TURN = ANGLE_STEPS >> 2;
const MOST_CARRIED = 0x9999; // as decimal digits

export class Ore extends Struct {
  get x() {
    return this.u8(ORE_X + 1);
  }

  get y() {
    return this.u8(ORE_Y + 1);
  }

  get type() {
    return this.u8(ORE_TYPE);
  }

  update(pool) {
    const timer = this.u8(ORE_TIMER) - 1;
    this.set8(ORE_TIMER, timer);
    if (timer === 0) pool.free(this);
    else move(this);
  }
}

export const createOre = () => new Pool(Ore, MAX_ORE, ORE_SIZE);

// One piece of a random type at x, y, drifting slowly. Returns null, and uses no random
// numbers, if the pool is full.
export function spawnOre(pool, random, x, y, drift = ORE_DRIFT_SHIFT, life = ORE_LIFETIME) {
  const ore = pool.allocate();
  if (ore === null) return null;
  const bits = random.next16();
  const heading = (bits >> 2) & ANGLE_MASK;
  const up = SIN_TABLE[(heading + QUARTER_TURN) & ANGLE_MASK];
  ore.set8(ORE_TYPE, bits & (ORE_TYPES - 1));
  ore.set16(ORE_X, x << 8);
  ore.set16(ORE_Y, y << 8);
  ore.set16(ORE_DX, shiftDown(SIN_TABLE[heading], drift));
  ore.set16(ORE_DY, shiftDown(up, drift));
  ore.set8(ORE_TIMER, life);
  return ore;
}

// One piece from the middle of each quarter in the mask `removed`, which has just been
// broken off this asteroid. With a `zone` (a Zone) the ore drifts and lasts as it says.
export function releaseOre(pool, random, asteroid, removed, zone = null) {
  for (let position = 0; position < 4; position++) {
    if (!(removed & (1 << position))) continue;
    const heading = (asteroid.angle + (position << 3) + 4) & ANGLE_MASK;
    const x = (asteroid.x + QUARTER_CENTRE[heading << 1]) & 0xff;
    let y = asteroid.y + QUARTER_CENTRE[(heading << 1) + 1];
    if (y < 0) y += PLAYFIELD_HEIGHT;
    if (y >= PLAYFIELD_HEIGHT) y -= PLAYFIELD_HEIGHT;
    if (zone === null) spawnOre(pool, random, x, y);
    else spawnOre(pool, random, x, y, zone.drift, zone.life);
  }
}

export function updateOre(pool) {
  for (let i = 0; i < pool.count; i++) {
    const ore = pool.records[i];
    if (ore.active) ore.update(pool);
  }
}

export function blastOre(pool, x, y, size = 1) {
  for (let i = 0; i < pool.count; i++) {
    const ore = pool.records[i];
    if (ore.active && inBlast(x, y, ore.x, ore.y, size)) pool.free(ore);
  }
}

export class Cargo extends Struct {
  constructor(bytes = new Uint8Array(CARGO_SIZE), base = 0) {
    super(bytes, base);
  }

  // The count for a type as decimal digits: 0x0123 means 123.
  digits(type) {
    return this.u16(CARGO_COUNTS + (type << 1));
  }

  // One more of a type, stopping at 9999.
  add(type) {
    const count = this.digits(type);
    if (count !== MOST_CARRIED) this.set16(CARGO_COUNTS + (type << 1), nextDigits(count));
  }

  // A hit on the ship: one of each type aboard is lost.
  loseOne() {
    for (let type = 0; type < ORE_TYPES; type++) {
      const count = this.digits(type);
      if (count !== 0) this.set16(CARGO_COUNTS + (type << 1), subtractDigits(count, 1));
    }
  }

  // Empties the hold, for a new game or after a delivery.
  clear() {
    for (let offset = 0; offset < CARGO_SIZE; offset++) this.set8(offset, 0);
  }
}

// Picks up every piece the ship is touching.
// `reach` is how near the ship's centre a piece is picked up: the ship's own (see Fleet).
export function collectOre(pool, ship, cargo, reach = ORE_COLLECT_RADIUS) {
  if (!ship.active) return;
  for (let i = 0; i < pool.count; i++) {
    const ore = pool.records[i];
    if (!ore.active || !near(ship.x, ship.y, ore.x, ore.y, reach)) continue;
    cargo.add(ore.type);
    pool.free(ore);
  }
}
