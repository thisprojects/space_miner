// What harms the ship: flying into asteroids, and its own rocket blasts. Each hit also costs
// one of each ore aboard.
import { SHIP_SAFE, FLEET_PLOUGHED, FLEET_HULL } from './structs.js';
import {
  ASTEROID_RADIUS, SHIP_RADIUS, COLLISION_DAMAGE, BLAST_DAMAGE, SAFE_UPDATES,
} from './constants.js';
import { SHIP_SHAPE } from './tables.js';
import { near, quarterAt, inBlast } from './collision.js';
import { damageAsteroid } from './asteroid.js';
import { releaseOre } from './ore.js';

// The vertices of the ship outline that hurt, with the centre, are in the fleet record (4 vertex
// numbers a ship: the nose and wing tips, or the Tank's shoulders and rear corners). With no fleet, the Scout's.
const SCOUT_HULL = new Uint8Array([0, 1, 7, 7]);
const hull = new Uint8Array(4); // the ship's, copied from the fleet at the start of each check
// A plough ship (the Tank) has a flat front: vertices 0 and 1 are the plough, and its hit vertices
// are the rear corners.
const PLOUGH_FRONT = new Uint8Array([0, 1]);
const PLOUGH_SKIP = 2; // in FLEET_PLOUGHED: the next ploughed quarter drops no ore

export function harm(ship, cargo, amount) {
  ship.damage(amount);
  cargo.loseOne();
}

// The position of the first quarter touched by one of the outline's `points`, or -1.
function touchedBy(ship, asteroid, points) {
  const first = (ship.angle << 4) + (ship.angle << 1); // angle * 18 bytes of outline
  for (let i = 0; i < points.length; i++) {
    const at = first + (points[i] << 1);
    const position = quarterAt(asteroid, ship.x + SHIP_SHAPE[at], ship.y + SHIP_SHAPE[at + 1]);
    if (position >= 0) return position;
  }
  return -1;
}

// The position of the quarter the ship's body is touching, or -1.
function touching(ship, asteroid, points) {
  const position = quarterAt(asteroid, ship.x, ship.y);
  return position >= 0 ? position : touchedBy(ship, asteroid, points);
}

// Flying into a quarter breaks it off, with no ore, and damages the ship. Then nothing can
// be collided with for SAFE_UPDATES, so one crash counts once. Returns true if it crashed.
// A ship with a plough (`fleet.plough`) breaks a quarter with its front corners alone for
// nothing: no damage, no pause (and `fleet.ploughed` is 1 for the update, for the sound). Every
// other quarter it ploughs drops a piece of ore, like a rocket's (`ore` and `random` are needed).
export function collideShip(ship, asteroids, cargo, fleet = null, ore = null, random = null, zone = null) {
  const plough = fleet !== null && fleet.plough;
  if (fleet !== null) fleet.set8(FLEET_PLOUGHED, fleet.u8(FLEET_PLOUGHED) & PLOUGH_SKIP);
  const safe = ship.u8(SHIP_SAFE) !== 0;
  if (!ship.active || (safe && !plough)) return false;
  for (let i = 0; i < hull.length; i++) hull[i] = fleet === null ? SCOUT_HULL[i] : fleet.u8(FLEET_HULL + i);
  for (let i = 0; i < asteroids.count; i++) {
    const asteroid = asteroids.records[i];
    if (!asteroid.active) continue;
    if (!near(ship.x, ship.y, asteroid.x, asteroid.y, ASTEROID_RADIUS + SHIP_RADIUS)) continue;
    let position = safe ? -1 : touching(ship, asteroid, hull);
    if (position >= 0) {
      damageAsteroid(asteroids, asteroid, 1 << position); // a tough one stays whole
      ship.set8(SHIP_SAFE, SAFE_UPDATES);
      harm(ship, cargo, COLLISION_DAMAGE);
      return true;
    }
    if (!plough) continue;
    position = touchedBy(ship, asteroid, PLOUGH_FRONT);
    if (position >= 0) {
      const hard = asteroid.tough;
      const removed = damageAsteroid(asteroids, asteroid, 1 << position, true);
      // Bit 1 of the flag byte says to skip this quarter's ore; it alternates, so half drop. A
      // tough asteroid's quarters always drop one.
      const skip = fleet.u8(FLEET_PLOUGHED) & PLOUGH_SKIP;
      if ((hard || skip === 0) && ore !== null) releaseOre(ore, random, asteroid, removed, zone);
      fleet.set8(FLEET_PLOUGHED, (hard ? skip : skip ^ PLOUGH_SKIP) | 1);
    }
  }
  return false;
}

// Damages the ship once for each rocket that has just gone off near it. Call it after
// updateRockets, as blastRockets.
export function blastShip(ship, rockets, cargo, size = 1) {
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!ship.active) return;
    if (!rocket.active || !rocket.exploded) continue;
    if (inBlast(rocket.x, rocket.y, ship.x, ship.y, size)) harm(ship, cargo, BLAST_DAMAGE);
  }
}
