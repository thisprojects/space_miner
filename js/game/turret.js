// A turret: fixed in place, it fires a homing rocket (enemyrocket.js) at a ship in range, and is
// destroyed by the player's rockets. Asteroids pass over it without harm.
import {
  Struct, FLAG_ACTIVE, TOUGH_PLINK, TURRET_FLAGS, TURRET_ARMOURED, TURRET_X, TURRET_Y, TURRET_HITS, TURRET_TIMER, TURRET_BARREL, TURRET_SIGHT, TURRET_PERIOD,
  TURRET_SIZE, SHIP_SAFE, ZONE_TURRET_HITS, ZONE_TURRET_RANGE, ZONE_TURRET_EVERY,
} from './structs.js';
import {
  MAX_TURRETS, TURRET_ARMOURED_ZONE, TURRET_PIERCE, TURRET_HIT_POINTS, TURRET_RANGE, TURRET_INTERVAL, TURRET_JITTER, TURRET_RADIUS,
  TURRET_CRASH_RADIUS, COLLISION_DAMAGE, SAFE_UPDATES, PLAYFIELD_HEIGHT,
} from './constants.js';
import { ZONE_TURRET_PLACES } from './tables.js';
import { Pool } from './pool.js';
import { near, inBlast } from './collision.js';
import { aimAt, launchEnemyRocket } from './enemyrocket.js';
import { explodeAt } from './explosion.js';
import { harm } from './damage.js';

export class Turret extends Struct {
  get x() {
    return this.u8(TURRET_X);
  }

  get y() {
    return this.u8(TURRET_Y);
  }

  get armoured() {
    return (this.u8(TURRET_FLAGS) & TURRET_ARMOURED) !== 0;
  }

  get hits() {
    return this.u8(TURRET_HITS);
  }

  // The quarter of the circle the ship is in: 0 up and right, then clockwise.
  get barrel() {
    return this.u8(TURRET_BARREL);
  }

  strikes(x, y) {
    return near(x, y, this.x, this.y, TURRET_RADIUS);
  }
}

export const createTurrets = () => new Pool(Turret, MAX_TURRETS, TURRET_SIZE);

// A turret sits on a byte boundary (x = 6 + 8n, up to 246), where its bitmap needs no shifting on the
// Spectrum, and never crosses the top or bottom. Places off the grid are moved onto it.
export function turretColumn(x) {
  const column = (x & 0xf8) | TURRET_RADIUS;
  return column > 256 - 16 + TURRET_RADIUS ? column - 8 : column;
}

export function turretRow(y) {
  if (y < TURRET_RADIUS) return TURRET_RADIUS;
  const lowest = PLAYFIELD_HEIGHT - 1 - TURRET_RADIUS;
  return y > lowest ? lowest : y;
}

// A whole turret at x, y (moved onto the grid), which first fires after a full interval. Returns null if there are two.
export function placeTurret(turrets, x, y) {
  const turret = turrets.allocate();
  if (turret === null) return null;
  turret.set8(TURRET_X, turretColumn(x));
  turret.set8(TURRET_Y, turretRow(y));
  turret.set8(TURRET_HITS, TURRET_HIT_POINTS);
  turret.set8(TURRET_TIMER, TURRET_INTERVAL);
  turret.set8(TURRET_SIGHT, TURRET_RANGE);
  turret.set8(TURRET_PERIOD, TURRET_INTERVAL);
  return turret;
}

// The turrets of zone number `number` arrive: `count` of them (1 or 2), at different places of its four,
// with the zone's hits, range and time between shots (`zone` is its figures).
export function arriveTurrets(turrets, number, count, zone, random) {
  const roll = random.next16();
  let pick = roll & 3;
  const step = 1 + ((roll >> 2) & 1); // 1 or 2 round the four, so the second is another place
  for (let i = 0; i < count; i++) {
    const at = (number << 3) + (pick << 1);
    const turret = placeTurret(turrets, ZONE_TURRET_PLACES[at], ZONE_TURRET_PLACES[at + 1]);
    if (turret === null) return;
    const every = zone.u8(ZONE_TURRET_EVERY);
    turret.set8(TURRET_HITS, zone.u8(ZONE_TURRET_HITS));
    turret.set8(TURRET_TIMER, every);
    turret.set8(TURRET_SIGHT, zone.u8(ZONE_TURRET_RANGE));
    turret.set8(TURRET_PERIOD, every);
    if (number >= TURRET_ARMOURED_ZONE) turret.set8(TURRET_FLAGS, FLAG_ACTIVE | TURRET_ARMOURED);
    pick = (pick + step) & 3;
  }
}

// Turns each barrel to the ship, and fires when its time is up. With the ship out of range, or
// both enemy rockets in flight, it waits at nothing and fires as soon as it can.
export function updateTurrets(turrets, ship, enemyRockets, random) {
  if (!ship.active) return;
  for (let i = 0; i < turrets.count; i++) {
    const turret = turrets.records[i];
    if (!turret.active) continue;
    turret.set8(TURRET_BARREL, aimAt(turret.x, turret.y, ship.x, ship.y) >> 3);
    const timer = turret.u8(TURRET_TIMER);
    if (timer !== 0) {
      turret.set8(TURRET_TIMER, timer - 1);
      continue;
    }
    if (!near(turret.x, turret.y, ship.x, ship.y, turret.u8(TURRET_SIGHT))) continue;
    if (launchEnemyRocket(enemyRockets, turret.x, turret.y, ship) === null) continue;
    turret.set8(TURRET_TIMER, turret.u8(TURRET_PERIOD) + (random.next16() & TURRET_JITTER));
  }
}

// One hit for each of the player's rockets that has just gone off on a turret or with it in the
// blast. A turret with none left is gone, in a ring. An armoured one takes nothing from a blast smaller
// than TURRET_PIERCE, which only sounds (`tough`, as a tough asteroid's plink). Call it after
// startExplosions. Returns how many were destroyed.
export function blastTurrets(turrets, rockets, explosions, size = 1, tough = null) {
  let gone = 0;
  for (let i = 0; i < rockets.count; i++) {
    const rocket = rockets.records[i];
    if (!rocket.active || !rocket.exploded) continue;
    for (let j = 0; j < turrets.count; j++) {
      const turret = turrets.records[j];
      if (!turret.active) continue;
      if (!turret.strikes(rocket.x, rocket.y) && !inBlast(rocket.x, rocket.y, turret.x, turret.y, size)) continue;
      if (turret.armoured && size < TURRET_PIERCE) {
        if (tough !== null) tough.set8(TOUGH_PLINK, 1);
        continue;
      }
      turret.set8(TURRET_HITS, turret.hits - 1);
      if (turret.hits !== 0) continue;
      explodeAt(explosions, turret.x, turret.y);
      turrets.free(turret);
      gone++;
    }
  }
  return gone;
}

// Flying into a turret hurts as flying into an asteroid does, the plough or not. The turret is
// unharmed. Returns true if the ship crashed.
export function collideTurrets(ship, turrets, cargo) {
  if (!ship.active || ship.u8(SHIP_SAFE) !== 0) return false;
  for (let i = 0; i < turrets.count; i++) {
    const turret = turrets.records[i];
    if (!turret.active || !near(ship.x, ship.y, turret.x, turret.y, TURRET_CRASH_RADIUS)) continue;
    ship.set8(SHIP_SAFE, SAFE_UPDATES);
    harm(ship, cargo, COLLISION_DAMAGE);
    return true;
  }
  return false;
}
