// The pacing tool: how long each zone takes, from the cost, pay and price tables.
//   node tools/pacing.js
// It prints a row for each zone in the order they open, and exits with an error if a zone is more than
// twice the target length in either direction, so a change to a table that breaks the pacing is caught
// by `node --test` (tests/pacing.test.js). It does not play the game: a level takes an assumed number of
// minutes, set below, and a typical level asks for the average amount of ore.
import { fileURLToPath } from 'node:url';
import {
  BUILD_COSTS, SHIP_PRICES, ZONE_TABLE, ZONE_NEXT, ZONE_SHIP,
} from '../js/game/tables.js';
import {
  ORE_REQUIRED_MIN, ORE_REQUIRED_SPREAD, CREDITS_PER_ORE, MISSION_BONUS, BUILDINGS, BUILDING_LEVELS,
} from '../js/game/constants.js';
import { ZONE_CEILING, ZONE_PAY, ZONE_FIGURES } from '../js/game/structs.js';
import { ZONE_NAMES } from '../js/platform/map.js';

const ORE = 4; // types
const NO_ZONE = 255;
const MOST_LEVELS = 200; // the loop's bound

// What the tool assumes, because it does not play.
export const ASSUMED = {
  minutesPerLevel: 2.5, // flying, shooting, collecting and delivering one level
  targetMin: 20, // minutes a zone should take
  targetMax: 30,
  limit: 2, // a zone is an error beyond this many times the target, either way
};

const decimal = (digits) => (digits >> 4) * 10 + (digits & 15); // 0x12 is twelve
const digits16 = (value) => decimal(value >> 8) * 100 + decimal(value & 255); // 0x0100 is a hundred
const decimal3 = (table, at) => decimal(table[at]) + decimal(table[at + 1]) * 100 + decimal(table[at + 2]) * 10000;

export const REAL_TABLES = {
  buildCosts: BUILD_COSTS, shipPrices: SHIP_PRICES, zoneTable: ZONE_TABLE, zoneNext: ZONE_NEXT, zoneShip: ZONE_SHIP,
};

// The zones in the order they open, starting from zone 0.
function spine(zoneNext) {
  const order = [];
  for (let zone = 0; zone !== NO_ZONE && order.length < zoneNext.length; zone = zoneNext[zone]) order.push(zone);
  return order;
}

// One row for each zone, in the order they open. `tables` are the generated tables (js/game/tables.js).
export function pacing(tables = REAL_TABLES, assumed = ASSUMED) {
  const { buildCosts, shipPrices, zoneTable, zoneNext, zoneShip } = tables;
  // The ore of each type that finishes a zone: every level of every building (the same in every zone).
  const cost = new Array(ORE).fill(0);
  for (let level = 0; level < BUILDINGS * BUILDING_LEVELS; level++) {
    for (let type = 0; type < ORE; type++) cost[type] += decimal(buildCosts[level * ORE + type]);
  }
  const spread = ORE_REQUIRED_SPREAD / 2; // the average of 0 to the mask
  return spine(zoneNext).map((zone) => {
    const ceiling = zoneTable[zone * ZONE_FIGURES + ZONE_CEILING];
    const pay = zoneTable[zone * ZONE_FIGURES + ZONE_PAY];
    // Levels until every type's ore delivered covers its cost; the difficulty, and with it the ore a
    // level asks for, rises one step a level up to the zone's ceiling.
    const delivered = new Array(ORE).fill(0);
    let levels = 0;
    let credits = 0;
    let lastLevel = 0;
    while (levels < MOST_LEVELS && delivered.some((have, type) => have < cost[type])) {
      const each = ORE_REQUIRED_MIN + Math.min(levels, ceiling) + spread; // of each type
      for (let type = 0; type < ORE; type++) delivered[type] += each;
      lastLevel = each * ORE * digits16(CREDITS_PER_ORE) * pay + digits16(MISSION_BONUS);
      credits += lastLevel;
      levels++;
    }
    const ship = [1, 2, 3].find((candidate) => (zoneShip[zone] >> candidate) & 1) ?? null;
    const price = ship === null ? 0 : decimal3(shipPrices, (ship - 1) * 18);
    // Levels more, at the pay of the last, to afford the ship from what the zone paid.
    const extra = price > credits ? Math.ceil((price - credits) / lastLevel) : 0;
    return {
      zone, name: ZONE_NAMES[zone], ceiling, pay, ore: cost.reduce((a, b) => a + b, 0), levels,
      minutes: levels * assumed.minutesPerLevel, credits: Math.round(credits), ship, price, extra,
      minutesWithShip: (levels + extra) * assumed.minutesPerLevel,
    };
  });
}

// The zones whose length is more than the limit times the target, either way: the messages.
export function problems(rows, assumed = ASSUMED) {
  const out = [];
  for (const row of rows) {
    if (row.minutes > assumed.targetMax * assumed.limit) out.push(`${row.name} takes ${row.minutes} minutes: over ${assumed.targetMax * assumed.limit}`);
    if (row.minutes < assumed.targetMin / assumed.limit) out.push(`${row.name} takes ${row.minutes} minutes: under ${assumed.targetMin / assumed.limit}`);
  }
  return out;
}

// Text for the terminal, with a mark on a zone outside the target.
export function report(rows, assumed = ASSUMED) {
  const cell = (value, width) => String(value).padStart(width);
  const lines = ['zone     pay  ceiling  ore  levels  minutes  credits  ship price  extra  with ship'];
  for (const row of rows) {
    const outside = row.minutes < assumed.targetMin || row.minutes > assumed.targetMax ? '  outside target' : '';
    lines.push(`${row.name.padEnd(8)} ${cell(row.pay, 3)}  ${cell(row.ceiling, 7)}  ${cell(row.ore, 3)}  ${cell(row.levels, 6)}  ${cell(row.minutes, 7)}  `
      + `${cell(row.credits, 7)}  ${cell(row.ship ?? '-', 4)} ${cell(row.price, 5)}  ${cell(row.extra, 5)}  ${cell(row.minutesWithShip, 9)}${outside}`);
  }
  const total = rows.reduce((sum, row) => sum + row.minutes, 0);
  const withShips = rows.reduce((sum, row) => sum + row.minutesWithShip, 0);
  lines.push(`to win: ${total} minutes, ${withShips} with the ships' prices (${assumed.minutesPerLevel} minutes a level; target ${assumed.targetMin} to ${assumed.targetMax} a zone)`);
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rows = pacing();
  console.log(report(rows));
  const bad = problems(rows);
  if (bad.length) {
    console.error(bad.join('\n'));
    process.exit(1);
  }
}
