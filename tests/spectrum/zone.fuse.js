// Runs in Fuse: npm run test:spectrum
// The zone record and what the zone's figures change: levels, waves, ore, against js/game/zone.js
// and the functions that take a zone.
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Zone } from '../../js/game/zone.js';
import { nextLevel } from '../../js/game/level.js';
import { spawnWave, updateWaves } from '../../js/game/waves.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { createOre, spawnOre } from '../../js/game/ore.js';
import { Stats } from '../../js/game/stats.js';
import { State } from '../../js/game/state.js';
import { Ship } from '../../js/game/ship.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';
import { ZONES } from '../../js/game/constants.js';

const skip = fuseMissing;
// `zone`, `tough` and `fleet` are the records scout.asm defines; each case copies its own zone over.
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/build-tables.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/zone.asm',
  '../tests/spectrum/scout.asm',
];

let seed = 31415;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// A zone record playing `zone`, with some levels and steps already reached in the others.
function zoneAt(zone, rubbish = false) {
  const record = new Zone();
  record.reset();
  record.load(zone);
  if (rubbish) for (let i = 0; i < ZONES; i++) { record.set8(s.ZONE_LEVEL + i, random(0x99) + 1); record.set8(s.ZONE_STEP + i, random(16)); }
  return record;
}
const intoZone = (at, code) => `
        ld hl, ${at.zone}
        ld de, zone
        ld bc, ${s.ZONE_SIZE}
        ldir
${code}
        ld hl, zone
        ld de, ${at.zone}
        ld bc, ${s.ZONE_SIZE}
        ldir`;

function statsAt(difficulty, level = 1) {
  const stats = new Stats(new Uint8Array(s.STATS_SIZE), 0);
  stats.reset();
  stats.set8(s.STATS_DIFFICULTY, difficulty);
  stats.set8(s.STATS_LEVEL, level);
  return stats.bytes;
}
const rnd = () => Uint8Array.of(1 + random(255), random(256));
// A generator whose state is the bytes, as the Z80 reads it: the constructor would reset it.
const generator = (bytes) => {
  const state = bytes[0] | (bytes[1] << 8);
  const g = new Random(bytes, 0);
  g.seed(state);
  return g;
};

test('a new game puts every zone at level 1 with the first zone\'s figures, and any zone loads', { skip }, async () => {
  const cases = [{
    name: 'reset',
    records: { zone: new Uint8Array(s.ZONE_SIZE).fill(0x77) },
    code: (a) => intoZone(a, '        call zone_reset'),
    js: (r) => { const z = new Zone(r.zone, 0); z.reset(); },
  }];
  for (let zone = 0; zone < ZONES; zone++) {
    cases.push({
      name: `load ${zone}`,
      records: { zone: zoneAt(5 - zone, true).bytes },
      code: (a) => intoZone(a, `        ld a, ${zone}\n        call zone_load`),
      js: (r) => new Zone(r.zone, 0).load(zone),
    });
  }
  await compareRecords(cases, { includes });
});

test('entering a zone gives its figures, level and steps; leaving keeps them', { skip }, async () => {
  const cases = [];
  for (let zone = 0; zone < ZONES; zone++) {
    cases.push({
      name: `enter ${zone}`,
      records: { zone: zoneAt(zone ^ 1, true).bytes, stats: statsAt(random(16), random(0x99) + 1) },
      code: (a) => intoZone(a, `        ld a, ${zone}\n        ld hl, ${a.stats}\n        call zone_enter`),
      js: (r) => new Zone(r.zone, 0).enter(zone, new Stats(r.stats, 0)),
    });
    cases.push({
      name: `save ${zone}`,
      records: { zone: zoneAt(zone, true).bytes, stats: statsAt(random(16), random(0x99) + 1) },
      code: (a) => intoZone(a, `        ld a, ${zone}\n        ld hl, ${a.stats}\n        call zone_save`),
      js: (r) => new Zone(r.zone, 0).save(zone, new Stats(r.stats, 0)),
    });
  }
  await compareRecords(cases, { includes });
});

test('difficulty stops at each zone\'s ceiling, and the levels go on', { skip }, async () => {
  const cases = [];
  for (let zone = 0; zone < ZONES; zone++) {
    for (const d of [0, 5, 6, 7, 8, 11, 12, 13, 15, 16]) {
      const ceiling = zoneAt(zone).ceiling;
      cases.push({
        name: `zone ${zone} (ceiling ${ceiling}), difficulty ${d}`,
        records: { zone: zoneAt(zone).bytes, stats: statsAt(d, 0x09), random: rnd() },
        code: (a) => intoZone(a, `        ld hl, ${a.stats}\n        ld de, ${a.random}\n        call level_next`),
        js: (r) => nextLevel(new Stats(r.stats, 0), generator(r.random), new Zone(r.zone, 0).ceiling),
      });
    }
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

test('a zone\'s wave has its size and speed, and comes after its wait', { skip }, async () => {
  const cases = [];
  for (let zone = 0; zone < ZONES; zone++) {
    for (const d of [0, 1, 2, 5, 9, 15]) {
      cases.push({
        name: `spawn in zone ${zone}, difficulty ${d}`,
        records: { zone: zoneAt(zone).bytes, craft: craft(random(256), random(160)), asteroids: createAsteroids().bytes, stats: statsAt(d), random: rnd() },
        code: (a) => intoZone(a, `        ld ix, ${a.craft}\n        ld hl, ${a.asteroids}\n        ld de, ${a.random}\n        ld bc, ${a.stats}\n        call waves_spawn`),
        js: (r) => {
          const rocks = createAsteroids();
          rocks.bytes.set(r.asteroids);
          spawnWave(rocks, generator(r.random), new Ship(r.craft, 0), new Stats(r.stats, 0), null, new Zone(r.zone, 0));
          r.asteroids.set(rocks.bytes);
        },
      });
    }
    const delay = zoneAt(zone).delay;
    for (const waiting of [0, delay - 2, delay - 1, delay + 1]) {
      const state = new State(new Uint8Array(s.STATE_SIZE), 0);
      state.set8(s.STATE_WAVE, Math.max(0, waiting));
      cases.push({
        name: `wait ${waiting} in zone ${zone} (delay ${delay})`,
        records: { zone: zoneAt(zone).bytes, state: state.bytes, asteroids: createAsteroids().bytes, stats: statsAt(random(16)), craft: craft(random(256), random(160)), random: rnd() },
        code: (a) => intoZone(a, `        ld hl, ${a.state}\n        ld de, ${a.asteroids}\n        ld bc, ${a.stats}\n        ld ix, ${a.craft}\n        ld iy, ${a.random}\n        call waves_update`),
        js: (r) => {
          const rocks = createAsteroids();
          rocks.bytes.set(r.asteroids);
          updateWaves(new State(r.state, 0), rocks, generator(r.random), new Ship(r.craft, 0), new Stats(r.stats, 0), null, new Zone(r.zone, 0));
          r.asteroids.set(rocks.bytes);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});

test('ore drifts and lasts as its zone says', { skip }, async () => {
  const cases = [];
  for (let zone = 0; zone < ZONES; zone++) {
    cases.push({
      name: `zone ${zone}`,
      records: { zone: zoneAt(zone).bytes, ore: createOre().bytes, random: new Uint8Array(2), places: Uint8Array.of(10, 20, 255, 159, 77, 80) },
      code: (a) => intoZone(a, `
        LOCAL t_next
        ld hl, ${a.random}
        ld de, 4321
        call random_seed
        ld ix, ${a.places}
        ld b, 3
t_next:
        push bc
        push ix
        ld b, (ix + 0)
        ld c, (ix + 1)
        ld hl, ${a.ore}
        ld de, ${a.random}
        call ore_spawn
        pop ix
        inc ix
        inc ix
        pop bc
        djnz t_next`),
      js: (r) => {
        const ore = createOre();
        const rng = new Random(r.random, 0);
        rng.seed(4321);
        const z = new Zone(r.zone, 0);
        for (let i = 0; i < 3; i++) spawnOre(ore, rng, r.places[i * 2], r.places[i * 2 + 1], z.drift, z.life);
        r.ore.set(ore.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});
