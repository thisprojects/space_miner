// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Cargo, createOre, collectOre } from '../../js/game/ore.js';
import { Ship } from '../../js/game/ship.js';
import * as s from '../../js/game/structs.js';
import { MAX_ORE, ORE_COLLECT_RADIUS } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/ore.asm', '../tests/spectrum/scout.asm',
];

let seed = 31;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

const cargoOf = (counts) => {
  const cargo = new Cargo();
  counts.forEach((count, type) => cargo.set16(s.CARGO_COUNTS + type * 2, count));
  return cargo.bytes;
};

test('one more of a type counts in decimal and stops at 9999, as in JavaScript', { skip }, async () => {
  const counts = [0x0000, 0x0009, 0x0099, 0x0199, 0x0999, 0x1999, 0x9989, 0x9990, 0x9998, 0x9999];
  const cases = [];
  for (const count of counts) {
    for (let type = 0; type < 4; type++) {
      cases.push({
        name: `type ${type} from ${count.toString(16)}`,
        records: { cargo: cargoOf([count, 0x0102, 0x0304, 0x0506]) },
        code: (a) => `
        ld hl, ${a.cargo}
        ld a, ${type}
        call cargo_add`,
        js: (records) => new Cargo(records.cargo, 0).add(type),
      });
    }
  }
  cases.push({
    name: 'clear',
    records: { cargo: cargoOf([1, 2, 3, 4]) },
    code: (a) => `        ld hl, ${a.cargo}\n        call cargo_clear`,
    js: (records) => new Cargo(records.cargo, 0).clear(),
  });
  await compareRecords(cases, { includes });
});

function ship(x, y, active = true) {
  const record = new Ship(new Uint8Array(s.SHIP_SIZE), 0);
  record.set16(s.SHIP_X, (x << 8) | 0x80);
  record.set16(s.SHIP_Y, (y << 8) | 0x80);
  record.set8(s.SHIP_FLAGS, active ? 1 : 0);
  return record.bytes;
}

test('the ship picks up the ore it touches, near misses and edges included', { skip }, async () => {
  const cases = [];
  const R = ORE_COLLECT_RADIUS;
  for (const [x, y] of [[128, 80], [0, 0], [255, 159], [2, 157], [253, 3]]) {
    for (let c = 0; c < 4; c++) {
      const ore = createOre();
      for (let i = 0; i < MAX_ORE; i++) {
        const piece = ore.records[i];
        piece.set8(s.ORE_FLAGS, i === 6 ? 0 : 1);
        // Distances around the radius: just inside, on it, just outside.
        const dx = random(2 * R + 5) - R - 2;
        const dy = random(2 * R + 5) - R - 2;
        piece.set8(s.ORE_X + 1, (x + dx) & 255);
        piece.set8(s.ORE_Y + 1, (y + dy + 160) % 160);
        piece.set8(s.ORE_TYPE, random(4));
      }
      cases.push({
        name: `at ${x}, ${y} (${c})`,
        records: { ore: ore.bytes, craft: ship(x, y, c !== 3), cargo: cargoOf([0x0098, 0x0005, 0x9999, 0]) },
        code: (a) => `
        ld hl, ${a.ore}
        ld ix, ${a.craft}
        ld de, ${a.cargo}
        call ore_collect`,
        js: (records) => {
          const pool = createOre();
          pool.bytes.set(records.ore);
          collectOre(pool, new Ship(records.craft, 0), new Cargo(records.cargo, 0));
          records.ore.set(pool.bytes);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});
