// The ring that shows where a rocket went off. It is for show only: the damage is done by
// blastRockets, once.
import {
  Struct, EXPLOSION_X, EXPLOSION_Y, EXPLOSION_AGE, EXPLOSION_SIZE,
} from './structs.js';
import { MAX_EXPLOSIONS, EXPLOSION_UPDATES } from './constants.js';
import { Pool } from './pool.js';

export class Explosion extends Struct {
  get x() {
    return this.u8(EXPLOSION_X);
  }

  get y() {
    return this.u8(EXPLOSION_Y);
  }

  get age() {
    return this.u8(EXPLOSION_AGE);
  }
}

export const createExplosions = () => new Pool(Explosion, MAX_EXPLOSIONS, EXPLOSION_SIZE);

// Ages every ring and frees those that have been shown in full: `rings` is how many a blast of
// the flown ship's size shows (its size and 3).
export function updateExplosions(explosions, rings = EXPLOSION_UPDATES) {
  for (let i = 0; i < explosions.count; i++) {
    const explosion = explosions.records[i];
    if (!explosion.active) continue;
    const age = explosion.age + 1;
    if (age === rings) explosions.free(explosion);
    else explosion.set8(EXPLOSION_AGE, age);
  }
}

// A ring at x, y. With the pool full there is none.
export function explodeAt(explosions, x, y) {
  const explosion = explosions.allocate();
  if (explosion === null) return;
  explosion.set8(EXPLOSION_X, x);
  explosion.set8(EXPLOSION_Y, y);
}

// Starts a ring for each rocket that has just gone off. Call it after updateExplosions and
// updateRockets. With the pool full there is no ring, though the blast still happens.
export function startExplosions(explosions, rockets) {
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!rocket.active || !rocket.exploded) continue;
    explodeAt(explosions, rocket.x, rocket.y);
  }
}
