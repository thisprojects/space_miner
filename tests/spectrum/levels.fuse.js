// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import {
  startLevel, deliver, levelComplete, nextLevel, waveSize, speedSteps,
} from '../../js/game/level.js';
import { spawnWave, updateWaves } from '../../js/game/waves.js';
import { Tough, updateTough } from '../../js/game/tough.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { Stats } from '../../js/game/stats.js';
import { State } from '../../js/game/state.js';
import { Ship } from '../../js/game/ship.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';
import {
  DIFFICULTY_MAX, MAX_ASTEROIDS, WAVE_DELAY,
} from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm', 'game/bcd.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/level.asm', 'game/tough.asm', 'game/waves.asm', '../tests/spectrum/scout.asm',
];

let seed = 2024;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

function statsAt(difficulty, level = 1) {
  const stats = new Stats(new Uint8Array(s.STATS_SIZE), 0);
  stats.reset();
  stats.set8(s.STATS_DIFFICULTY, difficulty);
  stats.set8(s.STATS_LEVEL, level);
  for (let i = 0; i < 8; i++) stats.set8(s.STATS_DELIVERED + i, random(256) & 0x99);
  stats.set8(s.STATS_TRIPS, 3);
  return stats.bytes;
}

// A generator whose state is state, as the Z80 reads it: JavaScript's constructor would reset it.
const generator = (bytes) => {
  const state = bytes[0] | (bytes[1] << 8);
  const g = new Random(bytes, 0);
  g.seed(state);
  return g;
};
const rnd = () => Uint8Array.of(1 + random(255), random(256));

test('each level asks for random amounts, as in JavaScript', { skip }, async () => {
  const cases = [];
  for (let d = 0; d <= DIFFICULTY_MAX; d++) {
    for (let k = 0; k < 3; k++) {
      cases.push({
        name: `difficulty ${d} (${k})`,
        records: { stats: statsAt(d), random: rnd() },
        code: (a) => `
        ld hl, ${a.stats}
        ld de, ${a.random}
        call level_start`,
        js: (records) => startLevel(new Stats(records.stats, 0), generator(records.random)),
      });
    }
  }
  await compareRecords(cases, { includes });
});

test('on to the next level stops at the last level and the hardest difficulty', { skip }, async () => {
  const cases = [];
  for (const [d, level] of [[0, 1], [3, 0x09], [8, 0x19], [14, 0x98], [15, 0x99], [15, 0x50], [2, 0x89]]) {
    cases.push({
      name: `difficulty ${d}, level ${level.toString(16)}`,
      records: { stats: statsAt(d, level), random: rnd() },
      code: (a) => `
        ld hl, ${a.stats}
        ld de, ${a.random}
        call level_next`,
      js: (records) => nextLevel(new Stats(records.stats, 0), generator(records.random)),
    });
  }
  await compareRecords(cases, { includes });
});

test('delivering counts in decimal and stops at 9999', { skip }, async () => {
  const cases = [];
  for (const [type, count] of [[0, 0], [1, 9], [2, 0x99], [3, 0x0999], [0, 0x9998], [1, 0x9999], [2, 0x1234], [3, 0x0100]]) {
    cases.push({
      name: `type ${type}, ${count.toString(16)}`,
      records: { stats: statsAt(0) },
      code: (a) => `
        ld hl, ${a.stats} + ${s.STATS_DELIVERED + type * 2}
        ld (hl), ${count & 255}
        inc hl
        ld (hl), ${count >> 8}
        ld hl, ${a.stats}
        ld a, ${type}
        call level_deliver`,
      js: (records) => {
        const stats = new Stats(records.stats, 0);
        stats.set16(s.STATS_DELIVERED + type * 2, count);
        deliver(stats, type);
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('the level is complete when each type has been delivered, and not before', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 24; c++) {
    const stats = new Stats(statsAt(0), 0);
    for (let t = 0; t < 4; t++) {
      const need = [0x0002, 0x0010, 0x0099, 0x0100][random(4)];
      stats.set16(s.STATS_REQUIRED + t * 2, need);
      // Short by one in one type, or exact, or more.
      const have = [need, need, need + (need === 0x0099 ? 1 : 1), need - 1, 0x0200][c % 5 === t ? 3 : random(3)];
      stats.set16(s.STATS_DELIVERED + t * 2, have & 0xffff);
    }
    cases.push({
      name: `case ${c}`,
      records: { stats: stats.bytes, out: new Uint8Array(1) },
      code: (a) => `
        ld hl, ${a.stats}
        call level_complete
        ld a, 0
        rla
        ld (${a.out}), a`,
      js: (records) => { records.out[0] = levelComplete(new Stats(records.stats, 0)) ? 1 : 0; },
    });
  }
  await compareRecords(cases, { includes });
});

test('wave size and speed steps follow the difficulty', { skip }, async () => {
  const cases = [];
  for (let d = 0; d <= DIFFICULTY_MAX; d++) {
    cases.push({
      name: `difficulty ${d}`,
      records: { stats: statsAt(d), out: new Uint8Array(2) },
      code: (a) => `
        ld hl, ${a.stats}
        call level_wave_size
        ld (${a.out}), a
        ld hl, ${a.stats}
        call level_speed_steps
        ld (${a.out} + 1), a`,
      js: (records) => {
        const stats = new Stats(records.stats, 0);
        records.out[0] = waveSize(stats);
        records.out[1] = speedSteps(stats);
      },
    });
  }
  await compareRecords(cases, { includes });
});

function craft(x, y) {
  const ship = new Ship(new Uint8Array(s.SHIP_SIZE), 0);
  ship.reset();
  ship.set16(s.SHIP_X, (x << 8) | 0x40);
  ship.set16(s.SHIP_Y, (y << 8) | 0x40);
  return ship.bytes;
}

test('a wave enters from the edges, safely away from the ship, as in JavaScript', { skip }, async () => {
  const cases = [];
  // Ships on every edge and in the middle, so that the first choice is often too near.
  const spots = [[0, 0], [128, 80], [250, 4], [3, 150], [128, 2], [4, 80], [255, 159], [100, 158]];
  for (let c = 0; c < 48; c++) {
    const [x, y] = spots[c % spots.length];
    const d = (c * 5) % (DIFFICULTY_MAX + 1);
    const asteroids = createAsteroids();
    const filled = c % 12 === 11 ? MAX_ASTEROIDS : c % 12 === 10 ? MAX_ASTEROIDS - 1 : 0;
    for (let i = 0; i < filled; i++) asteroids.records[i].set8(s.AST_FLAGS, 1);
    cases.push({
      name: `ship at ${x}, ${y}, difficulty ${d} (${c})`,
      records: { craft: craft(x, y), asteroids: asteroids.bytes, stats: statsAt(d), random: rnd() },
      code: (a) => `
        ld ix, ${a.craft}
        ld hl, ${a.asteroids}
        ld de, ${a.random}
        ld bc, ${a.stats}
        call waves_spawn`,
      js: (records) => {
        const rocks = createAsteroids();
        rocks.bytes.set(records.asteroids);
        spawnWave(rocks, generator(records.random), new Ship(records.craft, 0), new Stats(records.stats, 0));
        records.asteroids.set(rocks.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('the next wave comes once the sky has been clear for the delay', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 30; c++) {
    const waiting = [0, 1, WAVE_DELAY - 2, WAVE_DELAY - 1, 7][c % 5];
    const asteroids = createAsteroids();
    if (c % 3 === 0) asteroids.records[random(MAX_ASTEROIDS)].set8(s.AST_FLAGS, 1);
    const state = new State(new Uint8Array(s.STATE_SIZE), 0);
    state.set8(s.STATE_WAVE, waiting);
    cases.push({
      name: `waiting ${waiting} (${c})`,
      records: {
        state: state.bytes, asteroids: asteroids.bytes, stats: statsAt(c % 16), craft: craft(random(256), random(160)),
        random: rnd(),
      },
      code: (a) => `
        ld hl, ${a.state}
        ld de, ${a.asteroids}
        ld bc, ${a.stats}
        ld ix, ${a.craft}
        ld iy, ${a.random}
        call waves_update`,
      js: (records) => {
        const rocks = createAsteroids();
        rocks.bytes.set(records.asteroids);
        updateWaves(new State(records.state, 0), rocks, generator(records.random),
          new Ship(records.craft, 0), new Stats(records.stats, 0));
        records.asteroids.set(rocks.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

// The tough asteroids' record goes into the program's `tough` before the code, and comes back after.
const withTough = (at, code) => `
        ld hl, ${at.tough}
        ld de, tough
        ld bc, ${s.TOUGH_SIZE}
        ldir
${code}
        ld hl, tough
        ld de, ${at.tough}
        ld bc, ${s.TOUGH_SIZE}
        ldir`;

function toughOf(armed, later = 0) {
  const tough = new Tough();
  tough.set8(s.TOUGH_ARMED, armed);
  tough.set8(s.TOUGH_LATER, later);
  return tough.bytes;
}

test('a tough wave is all tough, and goes out; the cleared one starts normal waves again', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 18; c++) {
    const armed = c % 3; // normal, the next wave is tough, the tough wave is out
    cases.push({
      name: `armed ${armed}, difficulty ${(c * 5) % 16} (${c})`,
      records: {
        craft: craft(random(256), random(160)), asteroids: createAsteroids().bytes, stats: statsAt((c * 5) % 16),
        random: rnd(), tough: toughOf(armed, c & 1),
      },
      code: (a) => withTough(a, `
        ld ix, ${a.craft}
        ld hl, ${a.asteroids}
        ld de, ${a.random}
        ld bc, ${a.stats}
        call waves_spawn`),
      js: (records) => {
        const rocks = createAsteroids();
        rocks.bytes.set(records.asteroids);
        const tough = new Tough(records.tough, 0);
        spawnWave(rocks, generator(records.random), new Ship(records.craft, 0), new Stats(records.stats, 0), tough);
        records.asteroids.set(rocks.bytes);
      },
    });
    // The sky clear for the whole delay: a tough wave that was out is over.
    const state = new State(new Uint8Array(s.STATE_SIZE), 0);
    state.set8(s.STATE_WAVE, WAVE_DELAY - 1);
    cases.push({
      name: `clear after armed ${armed} (${c})`,
      records: {
        state: state.bytes, asteroids: createAsteroids().bytes, stats: statsAt(c % 16), craft: craft(random(256), random(160)),
        random: rnd(), tough: toughOf(armed, c & 1),
      },
      code: (a) => withTough(a, `
        ld hl, ${a.state}
        ld de, ${a.asteroids}
        ld bc, ${a.stats}
        ld ix, ${a.craft}
        ld iy, ${a.random}
        call waves_update`),
      js: (records) => {
        const rocks = createAsteroids();
        rocks.bytes.set(records.asteroids);
        updateWaves(new State(records.state, 0), rocks, generator(records.random),
          new Ship(records.craft, 0), new Stats(records.stats, 0), new Tough(records.tough, 0));
        records.asteroids.set(rocks.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('the time to the tough asteroids runs out as in JavaScript, in every zone', { skip }, async () => {
  const cases = [];
  // 60 seconds, then 180 after a tough wave, in GAMMA; never elsewhere. Long enough to run out.
  for (const [zone, later, updates] of [[2, 0, 1600], [2, 1, 4600], [0, 0, 1700], [5, 1, 300], [2, 0, 1475], [2, 0, 1476]]) {
    cases.push({
      name: `zone ${zone}, ${later ? 'after a tough wave' : 'first'}, ${updates} updates`,
      records: { tough: toughOf(0, later), log: new Uint8Array(1) },
      code: (a) => withTough(a, `
        LOCAL again
        ld bc, ${updates}
again:  push bc
        ld a, ${zone}
        call tough_update
        pop bc
        dec bc
        ld a, b
        or c
        jr nz, again`),
      js: (records) => {
        const tough = new Tough(records.tough, 0);
        for (let i = 0; i < updates; i++) updateTough(tough, zone);
      },
    });
  }
  await compareRecords(cases, { includes });
});
