// A turret's rocket. It steers towards the ship, turning one step every ENEMY_TURN_EVERY updates,
// and flies slower than the ship's top speed, so the ship can outrun it or dodge. It ends when its
// life runs out, or on the ship or an asteroid quarter, in a small flash (no blast ring).
import {
  Struct, ENEMY_ROCKET_X, ENEMY_ROCKET_Y, ENEMY_ROCKET_DX, ENEMY_ROCKET_DY, ENEMY_ROCKET_ANGLE,
  ENEMY_ROCKET_LEFT, ENEMY_ROCKET_WAIT, ENEMY_ROCKET_SIZE, FLAG_EXPLODED,
} from './structs.js';
import {
  MAX_ENEMY_ROCKETS, ENEMY_TURN_EVERY, ENEMY_ROCKET_LIFE, ENEMY_ROCKET_DAMAGE,
  ENEMY_ROCKET_RADIUS, ASTEROID_RADIUS, ANGLE_STEPS, PLAYFIELD_HEIGHT,
} from './constants.js';
import { SIN_TABLE } from './tables.js';
import { Pool } from './pool.js';
import { move } from './motion.js';
import { near, quarterAt } from './collision.js';
import { damageAsteroid } from './asteroid.js';
import { harm } from './damage.js';

const ANGLE_MASK = ANGLE_STEPS - 1;
const HALF_TURN = ANGLE_STEPS >> 1;
const HALF_HEIGHT = PLAYFIELD_HEIGHT >> 1;
const UP_TURN = ANGLE_STEPS - (ANGLE_STEPS >> 2); // SIN_TABLE[angle + UP_TURN] is minus the cosine

// How many of the four steps between an axis and the diagonal the shorter side `small` reaches,
// when the longer is `big`: its ratio over about 1/8, 5/16, 1/2 and 13/16, built from shifts.
function stepsFromAxis(small, big) {
  let steps = 0;
  if (small > big >> 3) steps++;
  if (small > (big >> 2) + (big >> 4)) steps++;
  if (small > big >> 1) steps++;
  if (small > (big >> 1) + (big >> 2) + (big >> 4)) steps++;
  return steps;
}

// The angle (0-31, 0 up, clockwise as the ship's) from x, y to x2, y2, the shorter way round the
// playfield. Signs of the two distances and a comparison of their sizes by shifts: no multiply,
// divide or table. Within about a third of a step (4 degrees).
export function aimAt(x, y, x2, y2) {
  let dx = (x2 - x) & 0xff;
  if (dx > 127) dx -= 256;
  let dy = y2 - y;
  if (dy >= HALF_HEIGHT) dy -= PLAYFIELD_HEIGHT;
  if (dy < -HALF_HEIGHT) dy += PLAYFIELD_HEIGHT;
  const wide = dx < 0 ? -dx : dx;
  const high = dy < 0 ? -dy : dy;
  // In the first quarter (right and up), then turned into the others.
  let angle = high >= wide ? stepsFromAxis(wide, high) : (ANGLE_STEPS >> 2) - stepsFromAxis(high, wide);
  if (dy > 0) angle = HALF_TURN - angle;
  if (dx < 0) angle = ANGLE_STEPS - angle;
  return angle & ANGLE_MASK;
}

export class EnemyRocket extends Struct {
  get x() {
    return this.u8(ENEMY_ROCKET_X + 1);
  }

  get y() {
    return this.u8(ENEMY_ROCKET_Y + 1);
  }

  get angle() {
    return this.u8(ENEMY_ROCKET_ANGLE);
  }

  get exploded() {
    return (this.u8(0) & FLAG_EXPLODED) !== 0;
  }

  // Sets the angle, and the velocity for it: 3 times SIN_TABLE, from a shift and an add.
  head(angle) {
    const across = SIN_TABLE[angle];
    const up = SIN_TABLE[(angle + UP_TURN) & ANGLE_MASK];
    this.set8(ENEMY_ROCKET_ANGLE, angle);
    this.set16(ENEMY_ROCKET_DX, (across << 1) + across);
    this.set16(ENEMY_ROCKET_DY, (up << 1) + up);
  }

  // One step towards the ship, once every ENEMY_TURN_EVERY updates.
  steer(ship) {
    const wait = this.u8(ENEMY_ROCKET_WAIT) - 1;
    if (wait > 0) {
      this.set8(ENEMY_ROCKET_WAIT, wait);
      return;
    }
    this.set8(ENEMY_ROCKET_WAIT, ENEMY_TURN_EVERY);
    const turn = (aimAt(this.x, this.y, ship.x, ship.y) - this.angle) & ANGLE_MASK;
    if (turn !== 0) this.head((this.angle + (turn < HALF_TURN ? 1 : -1)) & ANGLE_MASK);
  }

  hitsShip(ship) {
    return ship.active && near(this.x, this.y, ship.x, ship.y, ENEMY_ROCKET_RADIUS);
  }

  // True if it is on a quarter of an asteroid, which it breaks off (a tough one stays whole).
  breaksAsteroid(asteroids) {
    for (let i = 0; i < asteroids.count; i++) {
      const asteroid = asteroids.records[i];
      if (!asteroid.active || !near(this.x, this.y, asteroid.x, asteroid.y, ASTEROID_RADIUS)) continue;
      const position = quarterAt(asteroid, this.x, this.y);
      if (position >= 0) {
        damageAsteroid(asteroids, asteroid, 1 << position);
        return true;
      }
    }
    return false;
  }

  explode() {
    this.set8(0, this.u8(0) | FLAG_EXPLODED);
  }
}

export const createEnemyRockets = () => new Pool(EnemyRocket, MAX_ENEMY_ROCKETS, ENEMY_ROCKET_SIZE);

// A rocket at x, y heading for the ship. Returns null if both are in flight.
export function launchEnemyRocket(rockets, x, y, ship) {
  const rocket = rockets.allocate();
  if (rocket === null) return null;
  rocket.set16(ENEMY_ROCKET_X, x << 8);
  rocket.set16(ENEMY_ROCKET_Y, y << 8);
  rocket.head(aimAt(x, y, ship.x, ship.y));
  rocket.set8(ENEMY_ROCKET_LEFT, ENEMY_ROCKET_LIFE);
  rocket.set8(ENEMY_ROCKET_WAIT, ENEMY_TURN_EVERY);
  return rocket;
}

// Ends the flashes of the last update, then steers and moves the rest. One that reaches the ship
// takes ENEMY_ROCKET_DAMAGE from its hull and one of each ore.
export function updateEnemyRockets(rockets, ship, asteroids, cargo) {
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!rocket.active) continue;
    if (rocket.exploded) {
      rockets.free(rocket);
      continue;
    }
    const left = rocket.u8(ENEMY_ROCKET_LEFT) - 1;
    rocket.set8(ENEMY_ROCKET_LEFT, left);
    if (left === 0) {
      rockets.free(rocket);
      continue;
    }
    rocket.steer(ship);
    move(rocket);
    if (rocket.hitsShip(ship)) {
      harm(ship, cargo, ENEMY_ROCKET_DAMAGE);
      rocket.explode();
    } else if (rocket.breaksAsteroid(asteroids)) {
      rocket.explode();
    }
  }
}
