// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { collideShip, blastShip } from '../../js/game/damage.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { createRockets } from '../../js/game/rocket.js';
import { Debris } from '../../js/game/debris.js';
import { Cargo } from '../../js/game/ore.js';
import { Ship } from '../../js/game/ship.js';
import { subtractDigits } from '../../js/game/bcd.js';
import * as s from '../../js/game/structs.js';
import { MAX_ASTEROIDS, DEBRIS_UPDATES } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm', 'game/bcd.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', '../tests/spectrum/scout.asm', 'game/ship.asm', 'game/input.asm', 'game/damage.asm', 'game/debris.asm',
];

let seed = 8675;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

const cargoOf = (counts) => {
  const cargo = new Cargo();
  counts.forEach((count, type) => cargo.set16(s.CARGO_COUNTS + type * 2, count));
  return cargo.bytes;
};

test('a hit loses one of each ore aboard, in decimal, as in JavaScript', { skip }, async () => {
  const sets = [[0, 0, 0, 0], [1, 2, 3, 4], [0x0100, 0x0010, 0x1000, 0x0001], [0x9999, 0x0099, 0, 0x0200],
    [0x0010, 0x0100, 0x1000, 0x2000]];
  await compareRecords(sets.map((counts) => ({
    name: counts.map((c) => c.toString(16)).join(' '),
    records: { cargo: cargoOf(counts) },
    code: (a) => `        ld hl, ${a.cargo}\n        call cargo_lose_one`,
    js: (records) => new Cargo(records.cargo, 0).loseOne(),
  })), { includes });
  // The digit routines the loss is made from.
  await compareRecords([0x0001, 0x0010, 0x0100, 0x1000, 0x0200, 0x9999, 0x1234].map((value) => ({
    name: `previous ${value.toString(16)}`,
    records: { out: new Uint8Array(2) },
    code: (a) => `
        ld hl, ${value}
        call bcd_previous
        ld (${a.out}), hl`,
    js: (records) => {
      const result = subtractDigits(value, 1);
      records.out[0] = result & 255;
      records.out[1] = result >> 8;
    },
  })), { includes });
});

function craft(x, y, angle, { safe = 0, hull = 80, active = true } = {}) {
  const record = new Ship(new Uint8Array(s.SHIP_SIZE), 0);
  record.reset();
  record.set16(s.SHIP_X, (x << 8) | 0x40);
  record.set16(s.SHIP_Y, (y << 8) | 0x40);
  record.set8(s.SHIP_ANGLE, angle);
  record.set8(s.SHIP_SAFE, safe);
  record.set8(s.SHIP_HULL, hull);
  record.set8(s.SHIP_FLAGS, active ? 1 : 0);
  return record.bytes;
}

function field(near, count, full = false) {
  const asteroids = createAsteroids();
  for (let i = 0; i < (full ? MAX_ASTEROIDS : count); i++) {
    const a = asteroids.records[i];
    a.set8(s.AST_FLAGS, 1);
    const [cx, cy] = i === 0 ? near : [random(256), random(160)];
    a.set16(s.AST_X, (cx << 8) | 0x40);
    a.set16(s.AST_Y, (cy << 8) | 0x40);
    a.set8(s.AST_ANGLE, random(32));
    a.set8(s.AST_MASK, [15, 15, 15, 7, 11, 5, 10, 13][random(8)]);
    a.set16(s.AST_DX, random(200) - 100);
    a.set16(s.AST_DY, random(200) - 100);
  }
  return asteroids.bytes;
}

test('flying into asteroids breaks a quarter, hurts once and starts the safe time', { skip }, async () => {
  const cases = [];
  for (const [x, y] of [[128, 80], [2, 3], [253, 157], [100, 2], [4, 156]]) {
    for (let c = 0; c < 14; c++) {
      // The asteroid's middle 0-28 pixels from the ship: touching, brushing and clear.
      const near = [(x + random(57) - 28) & 255, (y + random(57) - 28 + 160) % 160];
      const options = { safe: c % 5 === 4 ? 7 : 0, hull: [80, 60, 20, 7][c % 4], active: c !== 13 };
      cases.push({
        name: `at ${x}, ${y} (${c})`,
        records: {
          craft: craft(x, y, random(32), options),
          asteroids: field(near, 1 + random(4), c % 7 === 6),
          cargo: cargoOf([5, 0, 0x99, 0x120]),
          out: new Uint8Array(1),
        },
        code: (a) => `
        ld ix, ${a.craft}
        ld hl, ${a.asteroids}
        ld de, ${a.cargo}
        call damage_collide_ship
        ld a, 0
        rla
        ld (${a.out}), a`,
        js: (records) => {
          const rocks = createAsteroids();
          rocks.bytes.set(records.asteroids);
          records.out[0] = collideShip(new Ship(records.craft, 0), rocks, new Cargo(records.cargo, 0)) ? 1 : 0;
          records.asteroids.set(rocks.bytes);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});

test('a blast near the ship hurts it once for each rocket', { skip }, async () => {
  const cases = [];
  for (const [x, y] of [[128, 80], [1, 1], [254, 158]]) {
    for (let c = 0; c < 10; c++) {
      const rockets = createRockets();
      for (let i = 0; i < 2; i++) {
        const r = rockets.records[i];
        r.set8(s.ROCKET_FLAGS, [5, 5, 1, 5][(c + i) % 4]);
        r.set8(s.ROCKET_X, (x + random(31) - 15) & 255);
        r.set8(s.ROCKET_Y, (y + random(31) - 15 + 160) % 160);
      }
      cases.push({
        name: `blast near ${x}, ${y} (${c})`,
        records: { craft: craft(x, y, 0, { hull: [80, 40, 27, 28][c % 4] }), rockets: rockets.bytes, cargo: cargoOf([3, 3, 0, 1]) },
        code: (a) => `
        ld ix, ${a.craft}
        ld hl, ${a.rockets}
        ld de, ${a.cargo}
        call damage_blast_ship`,
        js: (records) => {
          const r = createRockets();
          r.bytes.set(records.rockets);
          blastShip(new Ship(records.craft, 0), r, new Cargo(records.cargo, 0));
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});

test('the debris starts, ages and clears as in JavaScript', { skip }, async () => {
  await compareRecords([0, 1, 5, DEBRIS_UPDATES - 1, DEBRIS_UPDATES, DEBRIS_UPDATES + 3].map((updates) => ({
    name: `${updates} updates`,
    records: { pieces: new Uint8Array(s.DEBRIS_SIZE) },
    code: (a) => `
        LOCAL t_next, t_done
        ld hl, ${a.pieces}
        ld bc, 0x9d2f
        call debris_start
        ld a, ${updates}
        or a
        jr z, t_done
t_next:
        push af
        ld hl, ${a.pieces}
        call debris_update
        pop af
        dec a
        jr nz, t_next
t_done:`,
    js: (records) => {
      const d = new Debris(records.pieces, 0);
      d.start(0x9d, 0x2f);
      for (let i = 0; i < updates; i++) d.update();
    },
  })), { includes });
});
