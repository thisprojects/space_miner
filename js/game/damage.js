// What harms the ship: flying into asteroids, and its own rocket blasts. Each hit also costs
// one of each ore aboard.
import { SHIP_SAFE } from './structs.js';
import {
  ASTEROID_RADIUS, SHIP_RADIUS, COLLISION_DAMAGE, BLAST_DAMAGE, SAFE_UPDATES,
} from './constants.js';
import { SHIP_SHAPE } from './tables.js';
import { near, quarterAt, inBlast } from './collision.js';
import { damageAsteroid } from './asteroid.js';

// The nose and the two tail corners, as vertices of the ship outline. The centre is tested
// as well.
const HULL_POINTS = new Uint8Array([0, 1, 3]);

function harm(ship, cargo, amount) {
  ship.damage(amount);
  cargo.loseOne();
}

// The position of the quarter the ship is touching, or -1.
function touching(ship, asteroid) {
  if (!near(ship.x, ship.y, asteroid.x, asteroid.y, ASTEROID_RADIUS + SHIP_RADIUS)) return -1;
  let position = quarterAt(asteroid, ship.x, ship.y);
  const first = (ship.angle << 3) + (ship.angle << 1); // angle * 10 bytes of outline
  for (let i = 0; position < 0 && i < HULL_POINTS.length; i++) {
    const at = first + (HULL_POINTS[i] << 1);
    position = quarterAt(asteroid, ship.x + SHIP_SHAPE[at], ship.y + SHIP_SHAPE[at + 1]);
  }
  return position;
}

// Flying into a quarter breaks it off, with no ore, and damages the ship. Then nothing can
// be collided with for SAFE_UPDATES, so one crash counts once. Returns true if it crashed.
export function collideShip(ship, asteroids, cargo) {
  if (!ship.active || ship.u8(SHIP_SAFE) !== 0) return false;
  for (let i = 0; i < asteroids.count; i++) {
    const asteroid = asteroids.records[i];
    if (!asteroid.active) continue;
    const position = touching(ship, asteroid);
    if (position < 0) continue;
    damageAsteroid(asteroids, asteroid, 1 << position);
    ship.set8(SHIP_SAFE, SAFE_UPDATES);
    harm(ship, cargo, COLLISION_DAMAGE);
    return true;
  }
  return false;
}

// Damages the ship once for each rocket that has just gone off near it. Call it after
// updateRockets, as blastRockets.
export function blastShip(ship, rockets, cargo) {
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!ship.active) return;
    if (!rocket.active || !rocket.exploded) continue;
    if (inBlast(rocket.x, rocket.y, ship.x, ship.y)) harm(ship, cargo, BLAST_DAMAGE);
  }
}
