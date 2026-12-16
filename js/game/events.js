// Turns what has just happened in the game into sound effects. It does not touch the game:
// it looks at the records, compares them with how they were at the last update (kept in a
// `Heard` record), and asks the effects player for a sound. So no game code has to know
// about sound.
import {
  Struct, HEARD_STATE, HEARD_HULL, HEARD_ROCKETS, HEARD_EXPLOSIONS, HEARD_COUNTDOWN,
  HEARD_LASER_X, HEARD_LASER_Y, HEARD_CREDITS, HEARD_CARGO, HEARD_SIZE, STATS_FUEL,
  STATS_CREDITS, STATS_COUNTDOWN, LASER_X, LASER_Y, CARGO_SIZE,
} from './structs.js';
import {
  EFFECT_ENGINE, EFFECT_CURSOR, EFFECT_PICKUP, EFFECT_LAUNCH, EFFECT_BUY, EFFECT_EXPLOSION,
  EFFECT_HIT, EFFECT_LEVEL_COMPLETE, EFFECT_COUNTDOWN, EFFECT_LOW_FUEL, EFFECT_LOW_HULL,
  FUEL_LOW_BAR, HULL_LOW_BAR,
} from './constants.js';
import { STATE_PLAYING, STATE_RETURNING, STATE_MENU } from './state.js';
import { levelComplete } from './level.js';

export class Heard extends Struct {
  constructor(bytes = new Uint8Array(HEARD_SIZE), base = 0) {
    super(bytes, base);
  }

  reset() {
    for (let i = 0; i < HEARD_SIZE; i++) this.set8(i, 0);
  }
}

function countActive(pool) {
  let count = 0;
  for (let i = 0; i < pool.count; i++) if (pool.records[i].active) count++;
  return count;
}

// True if `count` bytes from `a` and `b` are the same.
function same(a, offsetA, b, offsetB, count) {
  for (let i = 0; i < count; i++) {
    if (a.u8(offsetA + i) !== b.u8(offsetB + i)) return false;
  }
  return true;
}

// One update, after the game's own. `game` needs state, ship, laser, stats, cargo, rockets
// and explosions. Asks `effects` (an Effects) for sounds from `table`.
export function updateEvents(heard, effects, table, game) {
  const {
    state, ship, laser, stats, cargo, rockets, explosions,
  } = game;
  const now = state.current;
  const before = heard.u8(HEARD_STATE);
  const steady = now === before; // not the update that changed screen
  const hull = ship.hull;
  const rocketCount = countActive(rockets);
  const explosionCount = countActive(explosions);
  const playing = now === STATE_PLAYING || now === STATE_RETURNING;
  const ask = (effect) => effects.request(table, effect);

  if (playing) {
    if (ship.active && ship.thrusting) ask(EFFECT_ENGINE);
    if (ship.active && stats.u8(STATS_FUEL) < FUEL_LOW_BAR) ask(EFFECT_LOW_FUEL);
    if (ship.active && hull < HULL_LOW_BAR) ask(EFFECT_LOW_HULL);
    if (steady) {
      if (rocketCount > heard.u8(HEARD_ROCKETS)) ask(EFFECT_LAUNCH);
      if (explosionCount > heard.u8(HEARD_EXPLOSIONS)) ask(EFFECT_EXPLOSION);
      if (hull < heard.u8(HEARD_HULL)) ask(EFFECT_HIT);
      // Ore changes hands only by being picked up, or when the ship is hurt.
      if (hull === heard.u8(HEARD_HULL)
        && !same(cargo, 0, heard, HEARD_CARGO, CARGO_SIZE)) ask(EFFECT_PICKUP);
      if (now === STATE_RETURNING && stats.u8(STATS_COUNTDOWN) !== heard.u8(HEARD_COUNTDOWN)) {
        ask(EFFECT_COUNTDOWN);
      }
      if (laser.on && (laser.u8(LASER_X) !== heard.u8(HEARD_LASER_X)
        || laser.u8(LASER_Y) !== heard.u8(HEARD_LASER_Y))) ask(EFFECT_CURSOR);
    }
  } else if (now === STATE_MENU) {
    if (steady) {
      // On the mothership screen the credits change only by buying.
      if (!same(stats, STATS_CREDITS, heard, HEARD_CREDITS, 3)) ask(EFFECT_BUY);
    } else if (before === STATE_RETURNING && levelComplete(stats)) {
      ask(EFFECT_LEVEL_COMPLETE);
    }
  }

  heard.set8(HEARD_STATE, now);
  heard.set8(HEARD_HULL, hull);
  heard.set8(HEARD_ROCKETS, rocketCount);
  heard.set8(HEARD_EXPLOSIONS, explosionCount);
  heard.set8(HEARD_COUNTDOWN, stats.u8(STATS_COUNTDOWN));
  heard.set8(HEARD_LASER_X, laser.u8(LASER_X));
  heard.set8(HEARD_LASER_Y, laser.u8(LASER_Y));
  for (let i = 0; i < 3; i++) heard.set8(HEARD_CREDITS + i, stats.u8(STATS_CREDITS + i));
  for (let i = 0; i < CARGO_SIZE; i++) heard.set8(HEARD_CARGO + i, cargo.u8(i));
}
