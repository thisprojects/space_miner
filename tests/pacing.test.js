// The pacing tool: its arithmetic on a small table, its limits, and the real tables inside them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pacing, problems, report, REAL_TABLES, ASSUMED } from '../tools/pacing.js';

const digits = (n) => Number.parseInt(String(n), 16); // 12 as 0x12

// Rows of ZONE_TABLE, one for each [ceiling, pay]; the turret figures after the pay are not the tool's.
const zoneRows = (...zones) => Uint8Array.from(zones.flatMap(([ceiling, pay]) => [ceiling, 0, 2, 25, 2, 250, pay, 1, 2, 80, 75]));

// Two zones: ALPHA then BETA; every level of every building costs 1 of each ore, so 9 of each finishes a zone.
const small = (changes = {}) => ({
  buildCosts: new Uint8Array(36).fill(digits(1)),
  shipPrices: new Uint8Array(54),
  zoneTable: zoneRows([0, 1], [0, 2]),
  zoneNext: Uint8Array.of(1, 255, 0, 0, 0, 0),
  zoneShip: Uint8Array.of(2, 4, 0, 0, 0, 0),
  ...changes,
});

test('the levels a zone takes: ore asked for each level, against the cost of the buildings', () => {
  // Ceiling 0: every level asks 2 + 1.5 of each type, so 9 needs 3 levels (10.5), and pays 4 types * 3.5 * 10.
  const [alpha, beta] = pacing(small(), ASSUMED);
  assert.deepEqual([alpha.name, beta.name], ['ALPHA', 'BETA']);
  assert.equal(alpha.levels, 3);
  assert.equal(alpha.minutes, 3 * ASSUMED.minutesPerLevel);
  assert.equal(alpha.credits, 3 * (4 * 3.5 * 10 * 1 + 100));
  assert.equal(beta.credits, 3 * (4 * 3.5 * 10 * 2 + 100)); // BETA pays double
});

test('the difficulty ceiling lets the levels ask for more ore, so the zone is shorter', () => {
  // Costs of 18 of each type. Ceiling 0 asks 3.5 a level: 6 levels. Ceiling 6 asks 3.5, 4.5, 5.5, 6.5: 4 levels.
  const rows = pacing(small({
    buildCosts: new Uint8Array(36).fill(digits(2)),
    zoneTable: zoneRows([6, 1], [0, 1]),
  }), ASSUMED);
  assert.deepEqual(rows.map((row) => row.levels), [4, 6]);
});

test('a changed table moves the figures', () => {
  const dearer = small({ buildCosts: new Uint8Array(36).fill(digits(2)) });
  assert.ok(pacing(dearer)[0].levels > pacing(small())[0].levels);
  const prices = small({ shipPrices: Uint8Array.from({ length: 54 }, (_, i) => (i % 3 === 2 ? digits(1) : 0)) });
  const priced = pacing(prices)[0]; // the Hauler's 10,000 credits
  assert.equal(priced.price, 10000);
  assert.ok(priced.extra > 0 && priced.minutesWithShip > priced.minutes);
});

test('a zone more than twice the target either way is a problem', () => {
  assert.deepEqual(problems(pacing(small(), { ...ASSUMED, minutesPerLevel: 3 })), [
    'ALPHA takes 9 minutes: under 10', 'BETA takes 9 minutes: under 10',
  ]);
  assert.deepEqual(problems(pacing(small(), { ...ASSUMED, minutesPerLevel: 21 })), [
    'ALPHA takes 63 minutes: over 60', 'BETA takes 63 minutes: over 60',
  ]);
  assert.deepEqual(problems(pacing(small(), { ...ASSUMED, minutesPerLevel: 5 })), []); // 15: outside the target, not the limit
});

test('the real tables give the six zones in the order they open, inside the limits', () => {
  const rows = pacing(REAL_TABLES);
  assert.deepEqual(rows.map((row) => row.name), ['ALPHA', 'BETA', 'GAMMA', 'ZETA', 'EPSILON', 'DELTA']);
  assert.deepEqual(problems(rows), []);
  // The ceilings and pay of the zone table, so a row read at the wrong place is caught.
  assert.deepEqual(rows.map((row) => row.ceiling), [6, 8, 12, 10, 14, 16]);
  assert.deepEqual(rows.map((row) => row.pay), [1, 1, 2, 2, 3, 3]);
  assert.ok(report(rows).includes('to win:'));
  assert.deepEqual(rows.slice(0, 3).map((row) => row.ship), [1, 2, 3]);
});
