// Asteroid records: spawning, drifting and slow rotation.
import {
  Struct, AST_X, AST_Y, AST_DX, AST_DY, AST_ANGLE, AST_SPIN_STEP, AST_SPIN_PERIOD,
  AST_SPIN_TIMER, AST_MASK, AST_OUTLINES, AST_SIZE, AST_FLAGS, FLAG_TOUGH,
} from './structs.js';
import {
  MAX_ASTEROIDS, ANGLE_STEPS, ASTEROID_SPIN_MIN, SPLIT_PUSH_SHIFT,
} from './constants.js';
import { SIN_TABLE, SPLIT_TABLE } from './tables.js';
import { Pool } from './pool.js';
import { move, shiftDown } from './motion.js';

const ANGLE_MASK = ANGLE_STEPS - 1;
const QUARTER_TURN = ANGLE_STEPS >> 2;
export const ALL_QUARTERS = 0x0f;

export class Asteroid extends Struct {
  get x() {
    return this.u8(AST_X + 1); // whole pixels
  }

  get y() {
    return this.u8(AST_Y + 1);
  }

  get angle() {
    return this.u8(AST_ANGLE);
  }

  // Only the Tank's plough breaks it (asteroids/tough.md).
  get tough() {
    return (this.u8(AST_FLAGS) & FLAG_TOUGH) !== 0;
  }

  makeTough() {
    this.set8(AST_FLAGS, this.u8(AST_FLAGS) | FLAG_TOUGH);
  }

  get mask() {
    return this.u8(AST_MASK);
  }

  // Which outline the quarter at position 0-3 uses.
  outline(position) {
    return (this.u8(AST_OUTLINES) >> (position << 1)) & 3;
  }

  update() {
    move(this);
    const timer = this.u8(AST_SPIN_TIMER) - 1;
    if (timer !== 0) {
      this.set8(AST_SPIN_TIMER, timer);
      return;
    }
    this.set8(AST_SPIN_TIMER, this.u8(AST_SPIN_PERIOD));
    this.set8(AST_ANGLE, (this.angle + this.u8(AST_SPIN_STEP)) & ANGLE_MASK);
  }
}

export const createAsteroids = () => new Pool(Asteroid, MAX_ASTEROIDS, AST_SIZE);

// A whole asteroid at x, y in pixels, drifting in a random direction. Returns null, and
// uses no random numbers, if the pool is full.
export function spawnAsteroid(asteroids, random, x, y) {
  const asteroid = asteroids.allocate();
  if (asteroid === null) return null;

  const motion = random.next16();
  const look = random.next16();
  const heading = motion & ANGLE_MASK;
  asteroid.set16(AST_X, x << 8);
  asteroid.set16(AST_Y, y << 8);
  // Speed is the sine table value: up to half a pixel per update.
  asteroid.set16(AST_DX, SIN_TABLE[heading]);
  asteroid.set16(AST_DY, SIN_TABLE[(heading + QUARTER_TURN) & ANGLE_MASK]);

  asteroid.set8(AST_ANGLE, (motion >> 5) & ANGLE_MASK);
  asteroid.set8(AST_SPIN_STEP, motion & 0x8000 ? ANGLE_MASK : 1);
  const period = ASTEROID_SPIN_MIN + ((motion >> 10) & 3);
  asteroid.set8(AST_SPIN_PERIOD, period);
  asteroid.set8(AST_SPIN_TIMER, period);
  asteroid.set8(AST_MASK, ALL_QUARTERS);
  asteroid.set8(AST_OUTLINES, look);
  return asteroid;
}

// Adds to the velocity, towards the middle of the quarter at position 0-3.
function push(asteroid, position) {
  const heading = (asteroid.angle + (position << 3) + (QUARTER_TURN >> 1)) & ANGLE_MASK;
  const up = SIN_TABLE[(heading + QUARTER_TURN) & ANGLE_MASK];
  asteroid.set16(AST_DX, asteroid.s16(AST_DX) + shiftDown(SIN_TABLE[heading], SPLIT_PUSH_SHIFT));
  asteroid.set16(AST_DY, asteroid.s16(AST_DY) - shiftDown(up, SPLIT_PUSH_SHIFT));
}

// Two quarters touching only at the centre become two asteroids, drifting apart. With no
// free record they stay together.
function separate(asteroids, asteroid) {
  const moved = SPLIT_TABLE[asteroid.mask];
  if (moved === 0) return;
  const other = asteroids.allocate();
  if (other === null) return;
  for (let offset = 0; offset < AST_SIZE; offset++) other.set8(offset, asteroid.u8(offset));
  const kept = asteroid.mask ^ moved;
  asteroid.set8(AST_MASK, kept);
  other.set8(AST_MASK, moved);
  const position = kept === 1 ? 0 : 1; // the other is opposite
  push(asteroid, position);
  push(other, position + 2);
}

// Breaks off the quarters in `hit` (a mask). Returns the mask of those that were there, so
// the caller knows what was shot off. An asteroid with nothing left is freed.
// A tough asteroid loses nothing unless `plough` (the Tank's front corner).
export function damageAsteroid(asteroids, asteroid, hit, plough = false) {
  if (asteroid.tough && !plough) return 0;
  const removed = asteroid.mask & hit;
  if (removed === 0) return 0;
  const left = asteroid.mask ^ removed;
  asteroid.set8(AST_MASK, left);
  if (left === 0) asteroids.free(asteroid);
  else separate(asteroids, asteroid);
  return removed;
}

export function updateAsteroids(asteroids) {
  for (let i = 0; i < asteroids.count; i++) {
    const asteroid = asteroids.records[i];
    if (asteroid.active) asteroid.update();
  }
}
