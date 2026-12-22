// Turns what has just happened in the game into sound effects. It does not touch the game:
// it looks at the records, compares them with how they were at the last update (kept in a
// `Heard` record), and asks the effects player for a sound. So no game code has to know
// about sound.
import {
  TOUGH_ALERT, TOUGH_PLINK, Struct, HEARD_STATE, HEARD_HULL, HEARD_ROCKETS, HEARD_EXPLOSIONS, HEARD_COUNTDOWN,
  HEARD_LASER, HEARD_LOW, HEARD_CREDITS, HEARD_CARGO, HEARD_WARN_TIMER, HEARD_FLASH,
  HEARD_CURSOR, HEARD_ENEMY_ROCKETS, HEARD_SIZE, STATS_FUEL, TALLY_LOT, BUILD_BUILT, BUILD_CURSOR,
  STATS_CREDITS, STATS_COUNTDOWN, CARGO_SIZE,
} from './structs.js';
import {
  EFFECT_ENGINE, EFFECT_LASER_ON, EFFECT_PICKUP, EFFECT_LAUNCH, EFFECT_BUY, EFFECT_EXPLOSION,
  EFFECT_HIT, EFFECT_LEVEL_COMPLETE, EFFECT_COUNTDOWN, EFFECT_WARNING, EFFECT_LASER_OFF, EFFECT_COIN, EFFECT_PING, EFFECT_FANFARE, EFFECT_VICTORY, EFFECT_TURRET_FIRE,
  EFFECT_PLOUGH, EFFECT_TOUGH, EFFECT_PLINK,
  FUEL_LOW_BAR, HULL_LOW_BAR, WARNING_PERIOD, WARNING_FLASH, FLASH_FUEL, FLASH_HULL,
} from './constants.js';
import { STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_TALLY, STATE_BUILD, STATE_MAP } from './state.js';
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

// Fuel or hull running low: a warning at once, then one every WARNING_PERIOD updates for as
// long as either stays low. The low bars flash red for WARNING_FLASH updates after it.
function warn(heard, low, ask) {
  let timer = heard.u8(HEARD_WARN_TIMER);
  let flash = 0;
  if (low === 0) {
    timer = 0;
  } else {
    if (timer !== 0) timer--;
    // Also at once when the second of the two becomes low.
    if (timer === 0 || (low & ~heard.u8(HEARD_LOW)) !== 0) {
      ask(EFFECT_WARNING);
      timer = WARNING_PERIOD;
    }
    const left = timer - (WARNING_PERIOD - WARNING_FLASH);
    if (left > 0 && ((left - 1) & 8) !== 0) flash = low; // on and off every 8 updates
  }
  heard.set8(HEARD_WARN_TIMER, timer);
  heard.set8(HEARD_LOW, low);
  heard.set8(HEARD_FLASH, flash);
}

// One update, after the game's own. `game` needs state, ship, laser, stats, cargo, rockets,
// explosions and, on their screens, tally and buildings. Asks `effects` (an Effects) for sounds from `table`.
export function updateEvents(heard, effects, table, game) {
  const {
    state, ship, laser, stats, cargo, rockets, explosions,
  } = game;
  const now = state.current;
  const before = heard.u8(HEARD_STATE);
  const steady = now === before; // not the update that changed screen
  const hull = ship.hull;
  const rocketCount = countActive(rockets);
  const enemyCount = countActive(game.enemyRockets);
  const explosionCount = countActive(explosions);
  const playing = now === STATE_PLAYING || now === STATE_RETURNING;
  const ask = (effect) => effects.request(table, effect);

  let low = 0;
  if (playing && ship.active) {
    if (stats.u8(STATS_FUEL) < FUEL_LOW_BAR) low |= FLASH_FUEL;
    if (hull < HULL_LOW_BAR) low |= FLASH_HULL;
  }
  warn(heard, low, ask);

  if (playing) {
    if (ship.active && ship.thrusting) ask(EFFECT_ENGINE);
    if (steady) {
      if (rocketCount > heard.u8(HEARD_ROCKETS)) ask(EFFECT_LAUNCH);
      if (enemyCount > heard.u8(HEARD_ENEMY_ROCKETS)) ask(EFFECT_TURRET_FIRE);
      if (explosionCount > heard.u8(HEARD_EXPLOSIONS)) ask(EFFECT_EXPLOSION);
      if (hull < heard.u8(HEARD_HULL)) ask(EFFECT_HIT);
      if (game.fleet.ploughed) ask(EFFECT_PLOUGH);
      if (game.tough.u8(TOUGH_ALERT)) ask(EFFECT_TOUGH);
      if (game.tough.u8(TOUGH_PLINK)) ask(EFFECT_PLINK);
      // Ore changes hands only by being picked up, or when the ship is hurt.
      if (hull === heard.u8(HEARD_HULL)
        && !same(cargo, 0, heard, HEARD_CARGO, CARGO_SIZE)) ask(EFFECT_PICKUP);
      if (now === STATE_RETURNING && stats.u8(STATS_COUNTDOWN) !== heard.u8(HEARD_COUNTDOWN)) {
        ask(EFFECT_COUNTDOWN);
      }
      if ((laser.on ? 1 : 0) !== heard.u8(HEARD_LASER)) {
        ask(laser.on ? EFFECT_LASER_ON : EFFECT_LASER_OFF);
      }
    }
  } else if (now === STATE_TALLY) {
    if (game.tally.u8(TALLY_LOT)) ask(EFFECT_COIN);
  } else if (now === STATE_BUILD) {
    const built = game.buildings.u8(BUILD_BUILT);
    if (built) ask(EFFECT_BUY);
    if (built === 2) ask(EFFECT_FANFARE); // the building completed its zone
    if (built === 3) ask(EFFECT_VICTORY); // the last zone: its own, longer sound
  } else if (now === STATE_MAP) {
    // A ping each time the frame moves to another zone, not on arriving at the map.
    if (steady && game.buildings.u8(BUILD_CURSOR) !== heard.u8(HEARD_CURSOR)) ask(EFFECT_PING);
  } else if (now === STATE_MENU) {
    if (steady) {
      // On the mothership screen the credits change only by buying.
      if (!same(stats, STATS_CREDITS, heard, HEARD_CREDITS, 3)) ask(EFFECT_BUY);
    } else if ((before === STATE_RETURNING || before === STATE_TALLY) && levelComplete(stats)) {
      ask(EFFECT_LEVEL_COMPLETE);
    }
  }

  heard.set8(HEARD_STATE, now);
  heard.set8(HEARD_HULL, hull);
  heard.set8(HEARD_ROCKETS, rocketCount);
  heard.set8(HEARD_ENEMY_ROCKETS, enemyCount);
  heard.set8(HEARD_EXPLOSIONS, explosionCount);
  heard.set8(HEARD_COUNTDOWN, stats.u8(STATS_COUNTDOWN));
  heard.set8(HEARD_LASER, laser.on ? 1 : 0);
  heard.set8(HEARD_CURSOR, game.buildings.u8(BUILD_CURSOR));
  for (let i = 0; i < 3; i++) heard.set8(HEARD_CREDITS + i, stats.u8(STATS_CREDITS + i));
  for (let i = 0; i < CARGO_SIZE; i++) heard.set8(HEARD_CARGO + i, cargo.u8(i));
}
