// What each level asks for, what has been delivered towards it, and how hard it is.
import {
  STATS_LEVEL, STATS_DIFFICULTY, STATS_DELIVERED, STATS_REQUIRED, STATS_TRIPS, STATS_TURRETS, STATS_GOAL,
} from './structs.js';
import {
  ORE_REQUIRED_MIN, ORE_REQUIRED_SPREAD, DIFFICULTY_MAX, WAVE_SIZE_MIN, WAVE_SIZE_MAX,
  SPEED_STEPS_MAX,
} from './constants.js';
import { ORE_TYPES } from './tables.js';
import { nextDigits, addDigits, subtractDigits } from './bcd.js';

const LAST_LEVEL = 0x99; // the panel has two digits
const MOST_DELIVERED = 0x9999;

// Chooses a random amount of each ore type, with nothing yet delivered.
export function startLevel(stats, random) {
  stats.set8(STATS_TRIPS, 0);
  const least = ORE_REQUIRED_MIN + stats.u8(STATS_DIFFICULTY);
  for (let type = 0; type < ORE_TYPES; type++) {
    const amount = least + (random.next16() & ORE_REQUIRED_SPREAD);
    let digits = 0;
    for (let i = 0; i < amount; i++) digits = nextDigits(digits);
    stats.set16(STATS_REQUIRED + (type << 1), digits);
    stats.set16(STATS_DELIVERED + (type << 1), 0);
  }
}

// One piece delivered, whether or not the level still needs it.
export function deliver(stats, type) {
  const at = STATS_DELIVERED + (type << 1);
  const count = stats.u16(at);
  if (count !== MOST_DELIVERED) stats.set16(at, nextDigits(count));
}

// How many of a type are still to be collected, counting what is aboard as well as what has
// been delivered. Decimal digits, and never below zero.
export function stillNeeded(stats, cargo, type) {
  const required = stats.u16(STATS_REQUIRED + (type << 1));
  const have = addDigits(stats.u16(STATS_DELIVERED + (type << 1)), cargo.digits(type));
  return have < required ? subtractDigits(required, have) : 0;
}

// Decimal digits compare in the same order as the numbers they stand for.
// Where the turrets are part of the level (STATS_GOAL) it is not finished while one is left.
export function levelComplete(stats) {
  if (stats.u8(STATS_GOAL) !== 0 && stats.u8(STATS_TURRETS) !== 0) return false;
  for (let type = 0; type < ORE_TYPES; type++) {
    const offset = type << 1;
    if (stats.u16(STATS_DELIVERED + offset) < stats.u16(STATS_REQUIRED + offset)) return false;
  }
  return true;
}

// `ceiling` is the zone's: difficulty stops there and the levels go on.
export function nextLevel(stats, random, ceiling = DIFFICULTY_MAX) {
  const level = stats.u8(STATS_LEVEL);
  if (level !== LAST_LEVEL) stats.set8(STATS_LEVEL, nextDigits(level));
  const step = stats.u8(STATS_DIFFICULTY);
  if (step < ceiling) stats.set8(STATS_DIFFICULTY, step + 1);
  startLevel(stats, random);
}

// Asteroids in each wave: one more every second level, from the zone's least.
export function waveSize(stats, least = WAVE_SIZE_MIN) {
  const size = least + (stats.u8(STATS_DIFFICULTY) >> 1);
  return size < WAVE_SIZE_MAX ? size : WAVE_SIZE_MAX;
}

// Quarters to add to the speed of new asteroids: one more every fourth level, and the zone's own.
export function speedSteps(stats, zoneSteps = 0) {
  const steps = stats.u8(STATS_DIFFICULTY) >> 2;
  return (steps < SPEED_STEPS_MAX ? steps : SPEED_STEPS_MAX) + zoneSteps;
}
