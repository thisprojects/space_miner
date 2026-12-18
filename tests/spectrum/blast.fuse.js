// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { createRockets, blastRockets } from '../../js/game/rocket.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { createOre } from '../../js/game/ore.js';
import {
  createExplosions, updateExplosions, startExplosions, explodeAt,
} from '../../js/game/explosion.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';
import { MAX_ROCKETS, MAX_EXPLOSIONS, MAX_ASTEROIDS, MAX_ORE } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm', 'game/rocket.asm',
  'game/explosion.asm', 'game/ore.asm', '../tests/spectrum/scout.asm', 'game/bcd.asm',
];

let seed = 4242;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// Some loose ore near the asteroids, so that blasts destroy some; the last few cases a full pool.
function loose(c, centres) {
  const ore = createOre();
  const count = c < 30 ? random(5) : MAX_ORE;
  for (let i = 0; i < count; i++) {
    const [x, y] = centres[random(centres.length)];
    const piece = ore.records[i];
    piece.set8(s.ORE_FLAGS, 1);
    piece.set8(s.ORE_X + 1, (x + random(30) - 15) & 255);
    piece.set8(s.ORE_Y + 1, (y + random(30) - 15 + 160) % 160);
    piece.set8(s.ORE_TIMER, 100);
  }
  return ore.bytes;
}

function rocketsAt(spots, exploded = true) {
  const rockets = createRockets();
  spots.forEach(([x, y], i) => {
    const rocket = rockets.records[i];
    rocket.set8(s.ROCKET_FLAGS, exploded ? 5 : 1);
    rocket.set8(s.ROCKET_X, x);
    rocket.set8(s.ROCKET_Y, y);
  });
  return rockets.bytes;
}

test('a blast breaks quarters, splits and releases ore as in JavaScript', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 36; c++) {
    const asteroids = createAsteroids();
    const count = c < 30 ? 1 + random(5) : MAX_ASTEROIDS; // the last few: a full pool
    const centres = [];
    for (let i = 0; i < count; i++) {
      const a = asteroids.records[i];
      a.set8(s.AST_FLAGS, 1);
      const x = random(256);
      const y = random(160);
      a.set16(s.AST_X, x << 8);
      a.set16(s.AST_Y, y << 8);
      a.set8(s.AST_ANGLE, random(32));
      a.set8(s.AST_MASK, [15, 15, 7, 11, 5, 10, 3, 12, 1][random(9)]);
      a.set16(s.AST_DX, random(300) - 150);
      a.set16(s.AST_DY, random(300) - 150);
      centres.push([x, y]);
    }
    // Rockets near asteroids, some on an edge, and sometimes one that has not gone off.
    const spots = centres.slice(0, MAX_ROCKETS).map(([x, y]) => [
      (x + random(25) - 12) & 255, (y + random(25) - 12 + 160) % 160]);
    if (c % 7 === 0) spots[0] = [random(2) * 255, random(2) * 159];
    cases.push({
      name: `blast ${c}, size ${c % 4}`,
      records: {
        rockets: rocketsAt(spots, c % 5 !== 4),
        asteroids: asteroids.bytes,
        ore: loose(c, centres),
        random: Uint8Array.of(0x34, 0x12),
      },
      code: (a) => `
        ld hl, ${a.rockets}
        ld de, ${a.asteroids}
        ld bc, ${a.ore}
        ld ix, ${a.random}
        ld a, ${c % 4}
        call rocket_blast_all`,
      js: (records) => {
        const r = createRockets();
        const a = createAsteroids();
        r.bytes.set(records.rockets);
        a.bytes.set(records.asteroids);
        const o = createOre();
        o.bytes.set(records.ore);
        const generator = new Random(records.random, 0); // which resets the state,
        generator.seed(0x1234); // so set it again
        blastRockets(r, a, o, generator, null, c % 4);
        records.asteroids.set(a.bytes);
        records.ore.set(o.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

// Rings: new ones from rockets that went off, then ageing, with the pool full or not.
test('rings start, age and are freed as in JavaScript', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 12; c++) {
    const explosions = createExplosions();
    const busy = [0, 1, 2, 3, 1, 0][c % 6] % (MAX_EXPLOSIONS + 1);
    for (let i = 0; i < busy; i++) {
      const e = explosions.records[i];
      e.set8(s.EXPLOSION_FLAGS, 1);
      e.set8(s.EXPLOSION_X, random(256));
      e.set8(s.EXPLOSION_Y, random(160));
      e.set8(s.EXPLOSION_AGE, random(4));
    }
    const spots = [[random(256), random(160)], [random(256), random(160)]];
    const updates = c % 6;
    cases.push({
      name: `rings ${c}: ${busy} busy, ${updates} updates, ${3 + (c % 4)} rings`,
      records: { explosions: explosions.bytes, rockets: rocketsAt(spots, c % 3 !== 2) },
      code: (a) => `
        LOCAL t_next, t_done
        ld hl, ${a.explosions}
        ld de, ${a.rockets}
        call explosion_start
        ld a, ${updates}
        or a
        jr z, t_done
t_next:
        push af
        ld hl, ${a.explosions}
        ld a, ${3 + (c % 4)}
        call explosion_update_all
        pop af
        dec a
        jr nz, t_next
t_done:`,
      js: (records) => {
        const e = createExplosions();
        const r = createRockets();
        e.bytes.set(records.explosions);
        r.bytes.set(records.rockets);
        startExplosions(e, r);
        for (let i = 0; i < updates; i++) updateExplosions(e, 3 + (c % 4));
        records.explosions.set(e.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('a ring at a point matches, with a full pool too', { skip }, async () => {
  await compareRecords([0, 2, 4].map((busy) => {
    const explosions = createExplosions();
    for (let i = 0; i < busy; i++) explosions.records[i].set8(s.EXPLOSION_FLAGS, 1);
    return {
      name: `${busy} busy`,
      records: { explosions: explosions.bytes },
      code: (a) => `
        ld hl, ${a.explosions}
        ld bc, 0x7ba5
        call explosion_at`,
      js: (records) => {
        const e = createExplosions();
        e.bytes.set(records.explosions);
        explodeAt(e, 0x7b, 0xa5);
        records.explosions.set(e.bytes);
      },
    };
  }), { includes });
});
