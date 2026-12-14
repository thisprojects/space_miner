// Loose ore: released from broken quarters, drifting until it is destroyed or times out.
import {
  Struct, ORE_X, ORE_Y, ORE_DX, ORE_DY, ORE_TYPE, ORE_TIMER, ORE_SIZE,
} from './structs.js';
import {
  MAX_ORE, ANGLE_STEPS, PLAYFIELD_HEIGHT, ORE_LIFETIME, ORE_DRIFT_SHIFT,
} from './constants.js';
import { SIN_TABLE, QUARTER_CENTRE, ORE_TYPES } from './tables.js';
import { Pool } from './pool.js';
import { move, shiftDown } from './motion.js';
import { inBlast } from './collision.js';

const ANGLE_MASK = ANGLE_STEPS - 1;
const QUARTER_TURN = ANGLE_STEPS >> 2;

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
export function spawnOre(pool, random, x, y) {
  const ore = pool.allocate();
  if (ore === null) return null;
  const bits = random.next16();
  const heading = (bits >> 2) & ANGLE_MASK;
  const up = SIN_TABLE[(heading + QUARTER_TURN) & ANGLE_MASK];
  ore.set8(ORE_TYPE, bits & (ORE_TYPES - 1));
  ore.set16(ORE_X, x << 8);
  ore.set16(ORE_Y, y << 8);
  ore.set16(ORE_DX, shiftDown(SIN_TABLE[heading], ORE_DRIFT_SHIFT));
  ore.set16(ORE_DY, shiftDown(up, ORE_DRIFT_SHIFT));
  ore.set8(ORE_TIMER, ORE_LIFETIME);
  return ore;
}

// One piece from the middle of each quarter in the mask `removed`, which has just been
// broken off this asteroid.
export function releaseOre(pool, random, asteroid, removed) {
  for (let position = 0; position < 4; position++) {
    if (!(removed & (1 << position))) continue;
    const heading = (asteroid.angle + (position << 3) + 4) & ANGLE_MASK;
    const x = (asteroid.x + QUARTER_CENTRE[heading << 1]) & 0xff;
    let y = asteroid.y + QUARTER_CENTRE[(heading << 1) + 1];
    if (y < 0) y += PLAYFIELD_HEIGHT;
    if (y >= PLAYFIELD_HEIGHT) y -= PLAYFIELD_HEIGHT;
    spawnOre(pool, random, x, y);
  }
}

export function updateOre(pool) {
  for (let i = 0; i < pool.count; i++) {
    const ore = pool.records[i];
    if (ore.active) ore.update(pool);
  }
}

export function blastOre(pool, x, y) {
  for (let i = 0; i < pool.count; i++) {
    const ore = pool.records[i];
    if (ore.active && inBlast(x, y, ore.x, ore.y)) pool.free(ore);
  }
}
