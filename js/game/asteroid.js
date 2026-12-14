// Asteroid records: spawning, drifting and slow rotation.
import {
  Struct, AST_X, AST_Y, AST_DX, AST_DY, AST_ANGLE, AST_SPIN_STEP, AST_SPIN_PERIOD,
  AST_SPIN_TIMER, AST_MASK, AST_OUTLINES, AST_SIZE,
} from './structs.js';
import { MAX_ASTEROIDS, ANGLE_STEPS, ASTEROID_SPIN_MIN } from './constants.js';
import { SIN_TABLE } from './tables.js';
import { Pool } from './pool.js';
import { move } from './motion.js';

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

export function updateAsteroids(asteroids) {
  for (let i = 0; i < asteroids.count; i++) {
    const asteroid = asteroids.records[i];
    if (asteroid.active) asteroid.update();
  }
}
