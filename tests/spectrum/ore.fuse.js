// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import {
  createOre, spawnOre, releaseOre, updateOre, blastOre,
} from '../../js/game/ore.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';
import { MAX_ORE } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/ore.asm', '../tests/spectrum/scout.asm', 'game/bcd.asm',
];

let seed = 99;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

function pool(busy, timers = () => 5) {
  const ore = createOre();
  busy.forEach((i) => {
    const piece = ore.records[i];
    piece.set8(s.ORE_FLAGS, 1);
    piece.set16(s.ORE_X, random(65536));
    piece.set16(s.ORE_Y, (random(160) << 8) | random(256));
    piece.set16(s.ORE_DX, random(400) - 200);
    piece.set16(s.ORE_DY, random(400) - 200);
    piece.set8(s.ORE_TYPE, random(4));
    piece.set8(s.ORE_TIMER, timers(i));
  });
  return ore.bytes;
}

test('a piece of ore is spawned as in JavaScript, and none with a full pool', { skip }, async () => {
  const cases = [];
  for (const busy of [[], [0, 1, 2], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7], [1, 3, 5]]) {
    for (const value of [1, 2, 1234, 0xace1, 0xffff]) {
      cases.push({
        name: `${busy.length} busy, seed ${value}`,
        records: { ore: pool(busy), random: new Uint8Array(2), places: Uint8Array.of(0, 5, 255, 159, 77, 80) },
        code: (a) => `
        LOCAL t_next
        ld hl, ${a.random}
        ld de, ${value}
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
        djnz t_next`,
        js: (records) => {
          const ore = createOre();
          ore.bytes.set(records.ore);
          const r = new Random(records.random, 0);
          r.seed(value);
          for (let i = 0; i < 3; i++) spawnOre(ore, r, records.places[i * 2], records.places[i * 2 + 1]);
          records.ore.set(ore.bytes);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});

test('ore drifts, wraps and fades as in JavaScript', { skip }, async () => {
  const cases = [];
  for (const updates of [1, 2, 3, 40, 250]) {
    cases.push({
      name: `${updates} updates`,
      records: {
        ore: pool([0, 1, 2, 4, 6, 7], (i) => [1, 2, 3, 40, 250, 249, 5, 255][i]),
      },
      code: (a) => `
        LOCAL t_next
        ld a, ${updates > 255 ? 255 : updates}
t_next:
        push af
        ld hl, ${a.ore}
        call ore_update_all
        pop af
        dec a
        jr nz, t_next`,
      js: (records) => {
        const ore = createOre();
        ore.bytes.set(records.ore);
        for (let i = 0; i < updates; i++) updateOre(ore);
        records.ore.set(ore.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('a blast destroys the ore within it, as in JavaScript', { skip }, async () => {
  const cases = [];
  for (const [x, y] of [[128, 80], [0, 0], [255, 159], [3, 157], [200, 5]]) {
    for (let c = 0; c < 8; c++) {
      const size = c % 4;
      const ore = createOre();
      for (let i = 0; i < MAX_ORE; i++) {
        const piece = ore.records[i];
        piece.set8(s.ORE_FLAGS, i === 5 ? 0 : 1);
        piece.set8(s.ORE_X + 1, (x + random(30) - 15) & 255);
        piece.set8(s.ORE_Y + 1, (y + random(30) - 15 + 160) % 160);
      }
      cases.push({
        name: `blast at ${x}, ${y}, size ${size} (${c})`,
        records: { ore: ore.bytes },
        code: (a) => `
        ld hl, ${a.ore}
        ld bc, ${(x << 8) | y}
        ld a, ${size}
        call ore_blast`,
        js: (records) => {
          const o = createOre();
          o.bytes.set(records.ore);
          blastOre(o, x, y, size);
          records.ore.set(o.bytes);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});

test('ore is released from each broken quarter as in JavaScript', { skip }, async () => {
  const cases = [];
  for (const [x, y] of [[128, 80], [2, 3], [250, 157], [100, 1]]) {
    for (const removed of [1, 2, 4, 8, 5, 10, 15, 0, 7]) {
      for (const busy of [[], [0, 1, 2, 3, 4, 5]]) {
        const rocks = createAsteroids();
        const a = rocks.records[0];
        a.set8(s.AST_FLAGS, 1);
        a.set16(s.AST_X, x << 8);
        a.set16(s.AST_Y, y << 8);
        a.set8(s.AST_ANGLE, (x + y + removed) & 31);
        cases.push({
          name: `${x}, ${y}, removed ${removed}, ${busy.length} busy`,
          records: { rock: rocks.bytes.slice(0, s.AST_SIZE), ore: pool(busy), random: new Uint8Array(2) },
          code: (t) => `
        ld hl, ${t.random}
        ld de, 777
        call random_seed
        ld ix, ${t.rock}
        ld a, ${removed}
        ld hl, ${t.ore}
        ld de, ${t.random}
        call ore_release`,
          js: (records) => {
            const ore = createOre();
            ore.bytes.set(records.ore);
            const r = new Random(records.random, 0);
            r.seed(777);
            const one = createAsteroids();
            one.bytes.set(records.rock);
            releaseOre(ore, r, one.records[0], removed);
            records.ore.set(ore.bytes);
          },
        });
      }
    }
  }
  await compareRecords(cases, { includes });
});
