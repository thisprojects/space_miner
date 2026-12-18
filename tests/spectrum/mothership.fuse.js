// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { deliverCargo, giveFreeFuel } from '../../js/game/mothership.js';
import { Cargo } from '../../js/game/ore.js';
import { Stats } from '../../js/game/stats.js';
import { Ship } from '../../js/game/ship.js';
import * as s from '../../js/game/structs.js';
import { FREE_FUEL } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/bcd.asm', 'game/random.asm',
  'game/level.asm', 'game/ore.asm', '../tests/spectrum/scout.asm', 'game/pool.asm', 'game/motion.asm', 'game/collision.asm',
  'game/asteroid.asm', 'game/input.asm', 'game/ship.asm', 'game/mothership.asm',
];

let seed = 777;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

function stats({ trips = 0, credits = 0, required = [2, 3, 4, 5], delivered = [0, 0, 0, 0] } = {}) {
  const record = new Stats(new Uint8Array(s.STATS_SIZE), 0);
  record.reset();
  record.credits = credits;
  record.set8(s.STATS_TRIPS, trips);
  required.forEach((n, t) => record.set16(s.STATS_REQUIRED + t * 2, n));
  delivered.forEach((n, t) => record.set16(s.STATS_DELIVERED + t * 2, n));
  return record.bytes;
}

function hold(counts) {
  const cargo = new Cargo(new Uint8Array(s.CARGO_SIZE), 0);
  counts.forEach((n, t) => cargo.set16(s.CARGO_COUNTS + t * 2, n));
  return cargo.bytes;
}

// `pay` is the zone's multiple (1 to 3), which the delivery reads from the zone record.
const deliverCase = (name, record, cargo, pay = 1) => ({
  name: `${name}${pay > 1 ? `, pay ${pay}` : ''}`,
  records: { stats: record, cargo, out: new Uint8Array(1) },
  code: (a) => `
        ld a, ${pay}
        ld (zone + ${s.ZONE_PAY}), a
        ld hl, ${a.stats}
        ld de, ${a.cargo}
        call mothership_deliver_cargo
        ld a, 0
        rla
        ld (${a.out}), a`,
  js: (r) => { r.out[0] = deliverCargo(new Stats(r.stats, 0), new Cargo(r.cargo, 0), pay) ? 1 : 0; },
});

test('delivering pays for every piece, and the bonus only for a whole level on the first trip', { skip }, async () => {
  const cases = [
    deliverCase('nothing carried', stats(), hold([0, 0, 0, 0])),
    deliverCase('some of each, level not done', stats(), hold([1, 1, 1, 1])),
    deliverCase('exactly what is asked', stats(), hold([2, 3, 4, 5])),
    deliverCase('more than asked', stats(), hold([9, 0x10, 0x25, 0x99])),
    deliverCase('not the first trip', stats({ trips: 1 }), hold([2, 3, 4, 5])),
    deliverCase('finished over two trips', stats({ delivered: [2, 3, 4, 4] }), hold([0, 0, 0, 1])),
    deliverCase('finished over two trips, but not the first', stats({ trips: 1, delivered: [2, 3, 4, 4] }), hold([0, 0, 0, 1])),
    deliverCase('rich, so credits stop at 999999', stats({ credits: 0x999990 }), hold([3, 0, 1, 0])),
    deliverCase('bonus on top of nearly full', stats({ credits: 0x999900 }), hold([2, 3, 4, 5])),
    deliverCase('delivered counts stop at 9999', stats({ delivered: [0x9998, 0x9999, 0, 0x9995] }), hold([3, 2, 1, 7])),
    deliverCase('999 pieces', stats(), hold([0x0999, 0, 0, 0])),
    deliverCase('every type, 120 each', stats({ required: [0x120, 0x100, 0x99, 0x120] }), hold([0x120, 0x120, 0x120, 0x120])),
  ];
  for (let c = 0; c < 10; c++) {
    cases.push(deliverCase(`random ${c}`,
      stats({
        trips: random(2), credits: random(0x1000),
        required: [0, 1, 2, 3].map(() => 1 + random(6)),
        delivered: [0, 1, 2, 3].map(() => random(7)),
      }),
      hold([0, 1, 2, 3].map(() => random(8))), 1 + (c % 3)));
  }
  cases.push(deliverCase('999 pieces', stats(), hold([0x0999, 0, 0, 0]), 3));
  cases.push(deliverCase('rich, so credits stop at 999999', stats({ credits: 0x999990 }), hold([3, 0, 1, 0]), 2));
  await compareRecords(cases, { includes });
});

test('a tank below the free amount is topped up to it', { skip }, async () => {
  const cases = [0, 1, FREE_FUEL - 1, FREE_FUEL, FREE_FUEL + 1, 255, 256, 700].map((fuel) => {
    const ship = new Ship(new Uint8Array(s.SHIP_SIZE), 0);
    ship.reset();
    ship.set16(s.SHIP_FUEL, fuel);
    return {
      name: `fuel ${fuel}`,
      records: { craft: ship.bytes },
      code: (a) => `
        ld ix, ${a.craft}
        call mothership_free_fuel`,
      js: (r) => giveFreeFuel(new Ship(r.craft, 0)),
    };
  });
  await compareRecords(cases, { includes });
});

// How long a delivery takes: not part of the pass mark, but a delivery of 9999 must not hang.
test('a delivery of 999 pieces, and the most that can be carried, do not hang the game', { skip }, async (t) => {
  const FRAME = 70908;
  const tries = [['999 pieces', 0x0999], ['9999 pieces', 0x9999]];
  const results = await runZ80(tries.map(([, pieces]) => ({
    code: `        LOCAL over, record, load
        jp over
record: DEFB ${[...stats({ required: [0x9999, 2, 2, 2] })].join(', ')}
load:   DEFB ${[...hold([pieces, 0, 0, 0])].join(', ')}
over:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld hl, record
        ld de, load
        call mothership_deliver_cargo
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  })), { includes: [...includes, 'platform/screen.asm'] });
  results.forEach(([frames], i) => {
    t.diagnostic(`${tries[i][0]}: ${frames} frames, about ${(frames / 50).toFixed(1)} seconds`);
    assert.ok(frames > 0 && frames < 255, `${tries[i][0]}: ${frames}`);
  });
});
