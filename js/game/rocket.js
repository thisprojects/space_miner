// Rockets fly in a straight line to the mark and go off at the first thing in the way.
import {
  Struct, ROCKET_FLAGS, ROCKET_X, ROCKET_Y, ROCKET_STEP_X, ROCKET_STEP_Y, ROCKET_MAJOR,
  ROCKET_MINOR, ROCKET_ERROR, ROCKET_LEFT, ROCKET_FUEL, ROCKET_SIZE, FLAG_STEEP,
  FLAG_EXPLODED, TOUGH_PLINK,
} from './structs.js';
import {
  PLAYFIELD_HEIGHT, MAX_ROCKETS, ROCKET_SPEED, ROCKET_RANGE, ORE_RADIUS,
} from './constants.js';
import { Pool } from './pool.js';
import { quarterAt, quartersWithin, near } from './collision.js';
import { damageAsteroid } from './asteroid.js';
import { releaseOre, blastOre } from './ore.js';

const HALF_HEIGHT = PLAYFIELD_HEIGHT >> 1;

export class Rocket extends Struct {
  get x() {
    return this.u8(ROCKET_X);
  }

  get y() {
    return this.u8(ROCKET_Y);
  }

  get exploded() {
    return (this.u8(ROCKET_FLAGS) & FLAG_EXPLODED) !== 0;
  }

  // Sets the path from x, y to the mark, the shorter way, across an edge if need be. `range` is
  // in pixels, at most 127.
  aim(x, y, markX, markY, range = ROCKET_RANGE) {
    this.set8(ROCKET_X, x);
    this.set8(ROCKET_Y, y);
    let dx = (markX - x) & 0xff;
    if (dx > 127) dx -= 256;
    let dy = markY - y;
    if (dy >= HALF_HEIGHT) dy -= PLAYFIELD_HEIGHT;
    if (dy < -HALF_HEIGHT) dy += PLAYFIELD_HEIGHT;
    this.set8(ROCKET_STEP_X, dx < 0 ? -1 : 1);
    this.set8(ROCKET_STEP_Y, dy < 0 ? -1 : 1);
    const across = dx < 0 ? -dx : dx;
    const down = dy < 0 ? -dy : dy;
    const steep = down > across;
    const major = steep ? down : across;
    if (steep) this.set8(ROCKET_FLAGS, this.u8(ROCKET_FLAGS) | FLAG_STEEP);
    this.set8(ROCKET_MAJOR, major);
    this.set8(ROCKET_MINOR, steep ? across : down);
    this.set8(ROCKET_ERROR, major >> 1);
    this.set8(ROCKET_LEFT, major);
    this.set8(ROCKET_FUEL, range << 1);
  }

  // One pixel along the path. Returns false if there is not enough range left for it. A
  // diagonal step costs half as much again, so the range is about the same every way.
  step() {
    let error = this.u8(ROCKET_ERROR) - this.u8(ROCKET_MINOR);
    const both = error < 0;
    const fuel = this.u8(ROCKET_FUEL) - (both ? 3 : 2);
    if (fuel < 0) return false;
    if (both) error += this.u8(ROCKET_MAJOR);
    this.set8(ROCKET_FUEL, fuel);
    this.set8(ROCKET_ERROR, error);
    const steep = (this.u8(ROCKET_FLAGS) & FLAG_STEEP) !== 0;
    if (both || !steep) this.set8(ROCKET_X, this.x + this.s8(ROCKET_STEP_X));
    if (both || steep) {
      let y = this.y + this.s8(ROCKET_STEP_Y);
      if (y < 0) y += PLAYFIELD_HEIGHT;
      if (y >= PLAYFIELD_HEIGHT) y -= PLAYFIELD_HEIGHT;
      this.set8(ROCKET_Y, y);
    }
    this.set8(ROCKET_LEFT, this.u8(ROCKET_LEFT) - 1);
    return true;
  }

  explode() {
    this.set8(ROCKET_FLAGS, this.u8(ROCKET_FLAGS) | FLAG_EXPLODED);
  }

  // Every pixel is checked, so nothing is jumped over. `speed` is the ship's rocket's, in pixels.
  update(asteroids, ore, speed = ROCKET_SPEED, turrets = null) {
    for (let i = 0; i < speed; i++) {
      if (this.u8(ROCKET_LEFT) === 0 || !this.step() || this.strikes(asteroids, ore, turrets)) {
        this.explode();
        return;
      }
    }
    if (this.u8(ROCKET_LEFT) === 0) this.explode();
  }

  strikes(asteroids, ore, turrets = null) {
    for (let i = 0; turrets !== null && i < turrets.count; i++) {
      const turret = turrets.records[i];
      if (turret.active && turret.strikes(this.x, this.y)) return true;
    }
    for (let i = 0; i < ore.count; i++) {
      const piece = ore.records[i];
      if (piece.active && near(this.x, this.y, piece.x, piece.y, ORE_RADIUS)) return true;
    }
    for (let i = 0; i < asteroids.count; i++) {
      const asteroid = asteroids.records[i];
      if (asteroid.active && quarterAt(asteroid, this.x, this.y) >= 0) return true;
    }
    return false;
  }
}

export const createRockets = () => new Pool(Rocket, MAX_ROCKETS, ROCKET_SIZE);

// Fires from the ship at the laser's mark, as far as `range` pixels. Returns null without a mark
// or a free rocket.
export function launchRocket(rockets, ship, laser, range = ROCKET_RANGE) {
  if (!ship.active || !laser.marked) return null;
  const rocket = rockets.allocate();
  if (rocket !== null) rocket.aim(ship.x, ship.y, laser.x, laser.y, range);
  return rocket;
}

// `speed` is the flown ship's rocket's: no swap can happen with a rocket in flight.
export function updateRockets(rockets, asteroids, ore, speed = ROCKET_SPEED, turrets = null) {
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!rocket.active) continue;
    if (rocket.exploded) rockets.free(rocket);
    else rocket.update(asteroids, ore, speed, turrets);
  }
}

// For each rocket that has just gone off: destroys the loose ore within reach, then breaks
// every quarter within reach, releasing its ore. Call it once after updateRockets: an
// exploded rocket lasts one update, so each blast happens once.
// A blast over a tough asteroid breaks nothing of it; `tough` (if given) is told, for the sound.
export function blastRockets(rockets, asteroids, ore, random, tough = null, size = 1, zone = null) {
  // All the loose ore first, so no blast destroys what another has just released.
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (rocket.active && rocket.exploded) blastOre(ore, rocket.x, rocket.y, size);
  }
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!rocket.active || !rocket.exploded) continue;
    for (let j = 0; j < asteroids.count; j++) {
      const asteroid = asteroids.records[j];
      if (!asteroid.active) continue;
      const hit = quartersWithin(asteroid, rocket.x, rocket.y, size);
      if (hit !== 0 && asteroid.tough && tough !== null) tough.set8(TOUGH_PLINK, 1);
      releaseOre(ore, random, asteroid, damageAsteroid(asteroids, asteroid, hit), zone);
    }
  }
}
