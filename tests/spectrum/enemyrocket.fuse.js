// Runs in Fuse: npm run test:spectrum
// A turret's rocket (z80/game/enemyrocket.asm) against js/game/enemyrocket.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import {
  aimAt, EnemyRocket, createEnemyRockets, launchEnemyRocket, updateEnemyRockets,
} from '../../js/game/enemyrocket.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { Cargo } from '../../js/game/ore.js';
import { Ship } from '../../js/game/ship.js';
import * as s from '../../js/game/structs.js';
import { MAX_ENEMY_ROCKETS, ENEMY_ROCKET_LIFE } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm', 'game/bcd.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', '../tests/spectrum/scout.asm', 'game/ship.asm', 'game/input.asm', 'game/damage.asm', 'game/debris.asm',
  'game/enemyrocket.asm',
];

let seed = 4242;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// Pairs of points: the middle, the edges and corners, distances of every size, then at random.
function pairs(count) {
  const list = [];
  for (const [x, y] of [[128, 80], [0, 0], [255, 159], [3, 157], [252, 2]]) {
    for (const dx of [-128, -127, -90, -33, -8, -1, 0, 1, 2, 7, 8, 40, 77, 127]) {
      for (const dy of [-79, -80, -41, -9, -1, 0, 1, 3, 8, 30, 79, 80]) {
        list.push([x, y, (x + dx) & 255, (y + dy + 160) % 160]);
      }
    }
  }
  while (list.length < count) list.push([random(256), random(160), random(256), random(160)]);
  return list.slice(0, count);
}

test('the angle to a point is the same as in JavaScript, across the edges too', { skip }, async () => {
  const all = pairs(1200);
  const cases = [];
  for (let at = 0; at < all.length; at += 100) {
    const list = all.slice(at, at + 100);
    cases.push({
      name: `pairs ${at} to ${at + list.length}`,
      records: { points: Uint8Array.from(list.flat()), angles: new Uint8Array(list.length) },
      code: (a) => `
        LOCAL t_next
        ld hl, ${a.points}
        ld ix, ${a.angles}
        ld a, ${list.length}
t_next:
        push af
        push hl
        ld b, (hl)
        inc hl
        ld c, (hl)
        inc hl
        ld d, (hl)
        inc hl
        ld e, (hl)
        call enemyrocket_aim
        ld (ix + 0), a
        inc ix
        pop hl
        ld de, 4
        add hl, de
        pop af
        dec a
        jr nz, t_next`,
      js: (records) => {
        list.forEach(([x, y, x2, y2], i) => { records.angles[i] = aimAt(x, y, x2, y2); });
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('every angle gives the same velocity as in JavaScript', { skip }, async () => {
  await compareRecords([{
    name: 'all 32 angles',
    records: { rockets: new Uint8Array(32 * s.ENEMY_ROCKET_SIZE) },
    code: (a) => `
        LOCAL t_next
        ld ix, ${a.rockets}
        ld c, 0
t_next:
        ld a, c
        push bc
        call enemyrocket_head
        pop bc
        ld de, ${s.ENEMY_ROCKET_SIZE}
        add ix, de
        inc c
        ld a, c
        cp 32
        jr nz, t_next`,
    js: (records) => {
      for (let angle = 0; angle < 32; angle++) {
        new EnemyRocket(records.rockets, angle * s.ENEMY_ROCKET_SIZE).head(angle);
      }
    },
  }], { includes });
});

const cargoOf = (counts) => {
  const cargo = new Cargo();
  counts.forEach((count, type) => cargo.set16(s.CARGO_COUNTS + type * 2, count));
  return cargo.bytes;
};

// Two rockets among asteroids and a ship, for `updates` updates. Half start near the ship, half
// near an asteroid, some pointing away.
function flight(name, craft, updates, { hull = 80, dead = false } = {}) {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_X, (craft[0] << 8) | 0x40);
  ship.set16(s.SHIP_Y, (craft[1] << 8) | 0x40);
  ship.set8(s.SHIP_HULL, hull);
  if (dead) ship.set8(s.SHIP_FLAGS, 0);
  const asteroids = createAsteroids();
  const centres = [];
  for (let i = 0; i < 5; i++) {
    const a = asteroids.records[i];
    a.set8(s.AST_FLAGS, i === 4 ? 3 : 1); // the last is tough
    a.set16(s.AST_X, random(256) << 8);
    a.set16(s.AST_Y, random(160) << 8);
    a.set8(s.AST_ANGLE, random(32));
    a.set8(s.AST_MASK, [15, 15, 5, 7, 15][i]);
    centres.push([a.x, a.y]);
  }
  const rockets = createEnemyRockets();
  for (let i = 0; i < MAX_ENEMY_ROCKETS; i++) {
    const [x, y] = i === 0 && random(2) ? centres[random(centres.length)]
      : [(craft[0] + random(90) - 45) & 255, (craft[1] + random(60) - 30 + 160) % 160];
    const rocket = launchEnemyRocket(rockets, (x - 14 + random(5) + 256) & 255, (y - 12 + 160) % 160, ship);
    rocket.head((rocket.angle + random(3) * 5) & 31);
  }
  return {
    name: `${name}, ${updates} updates`,
    records: {
      ship: ship.bytes, cargo: cargoOf([3, 3, 0, 1]), asteroids: asteroids.bytes, rockets: rockets.bytes,
    },
    code: (a) => `
        LOCAL t_round, t_start, t_n
        jr t_start
t_n:    DEFB 0
t_start:
        xor a
        ld (t_n), a
t_round:
        ld hl, ${a.rockets}
        ld ix, ${a.ship}
        ld de, ${a.asteroids}
        ld bc, ${a.cargo}
        call enemyrocket_update_all
        ld a, (t_n)
        inc a
        ld (t_n), a
        cp ${updates}
        jp nz, t_round`,
    js: (records) => {
      const r = createEnemyRockets();
      const a = createAsteroids();
      r.bytes.set(records.rockets);
      a.bytes.set(records.asteroids);
      const craftHere = new Ship(records.ship, 0);
      const cargo = new Cargo(records.cargo, 0);
      for (let n = 0; n < updates; n++) updateEnemyRockets(r, craftHere, a, cargo);
      records.rockets.set(r.bytes);
      records.asteroids.set(a.bytes);
    },
  };
}

test('rockets steer, fly, hit and end as in JavaScript', { skip }, async () => {
  const cases = [];
  for (const craft of [[128, 80], [250, 155], [3, 3], [128, 2], [5, 80], [200, 40]]) {
    for (let i = 0; i < 6; i++) cases.push(flight(`near ${craft}`, craft, 30 + i * 7));
  }
  for (let i = 0; i < 4; i++) cases.push(flight('to the end of their life', [128, 80], ENEMY_ROCKET_LIFE + 5));
  await compareRecords(cases, { includes });
});

test('a weak hull is destroyed by a rocket, and a lost ship is only steered for', { skip }, async () => {
  const cases = [];
  for (let i = 0; i < 6; i++) cases.push(flight('weak hull', [128, 80], 60, { hull: 10 + i }));
  for (let i = 0; i < 4; i++) cases.push(flight('no ship', [100, 100], 60, { dead: true }));
  await compareRecords(cases, { includes });
});

test('a rocket launches heading for the ship, and a third finds the pool full', { skip }, async () => {
  const cases = [];
  for (const [ox, oy, sx, sy] of pairs(30)) {
    const ship = new Ship();
    ship.reset();
    ship.set16(s.SHIP_X, sx << 8);
    ship.set16(s.SHIP_Y, sy << 8);
    cases.push({
      name: `from ${ox},${oy} to ${sx},${sy}`,
      records: { ship: ship.bytes, rockets: new Uint8Array(2 * s.ENEMY_ROCKET_SIZE), status: new Uint8Array(3) },
      code: (a) => `
        LOCAL t_next
        ld c, 3
t_next:
        push bc
        ld hl, ${a.rockets}
        ld bc, ${(ox << 8) | oy}
        ld de, ${a.ship}
        call enemyrocket_launch
        sbc a, a
        pop bc
        ld hl, ${a.status}
        ld e, c
        ld d, 0
        add hl, de
        dec hl
        ld (hl), a
        dec c
        jr nz, t_next`,
      js: (records) => {
        const pool = createEnemyRockets();
        const craft = new Ship(records.ship, 0);
        for (let n = 0; n < 3; n++) {
          const rocket = launchEnemyRocket(pool, ox, oy, craft);
          records.status[2 - n] = rocket === null ? 255 : 0;
        }
        records.rockets.set(pool.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
  assert.equal(MAX_ENEMY_ROCKETS, 2);
});

// Two rockets in flight, none about to hit anything, among 0, 3 and 8 asteroids: three updates each
// time, so that the turn (every third update) is in the average; the cost of putting the rockets
// back is taken off. Timed with the frame counter.
test('T-states for two enemy rockets in flight', { skip }, async (t) => {
  const FRAME = 70908;
  const RUNS = 32;
  const UPDATES = 3;
  const scene = (asteroidCount, near) => {
    const rockets = createEnemyRockets();
    const ship = new Ship();
    ship.reset();
    ship.set16(s.SHIP_X, 220 << 8);
    ship.set16(s.SHIP_Y, 20 << 8);
    for (let i = 0; i < MAX_ENEMY_ROCKETS; i++) launchEnemyRocket(rockets, 30 + i * 10, 100 + i * 8, ship);
    const asteroids = createAsteroids();
    for (let i = 0; i < asteroidCount; i++) {
      asteroids.records[i].set8(s.AST_FLAGS, 1);
      // spread over the field, or each a little from a rocket: near enough to be looked at
      asteroids.records[i].set16(s.AST_X, (near ? 30 + (i & 1) * 10 + 26 : 20 + i * 28) << 8);
      asteroids.records[i].set16(s.AST_Y, (near ? 100 + (i & 1) * 8 : 30 + (i & 1) * 20) << 8);
      asteroids.records[i].set8(s.AST_MASK, 15);
    }
    return [rockets.bytes, asteroids.bytes, ship.bytes, cargoOf([3, 3, 0, 1])];
  };
  const tries = [['only putting the rockets back', 0, false, false], ['no asteroids', 0, false, true],
    ['3 asteroids, far', 3, false, true], ['8 asteroids, far', 8, false, true],
    ['3 asteroids, each near a rocket', 3, true, true], ['8 asteroids, 2 near the rockets', 8, true, true]];
  const results = await runZ80(tries.map(([, asteroidCount, near, update]) => {
    const [rockets, asteroids, ship, cargo] = scene(asteroidCount, near);
    return {
      code: `        LOCAL again, over, template, field, craft, goods, flying, steps
        jp over
template: DEFB ${[...rockets].join(', ')}
field:  DEFB ${[...asteroids].join(', ')}
craft:  DEFB ${[...ship].join(', ')}
goods:  DEFB ${[...cargo].join(', ')}
flying: DEFS ${s.ENEMY_ROCKET_SIZE * MAX_ENEMY_ROCKETS}
over:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, ${RUNS}
again:  push bc
        ld hl, template
        ld de, flying
        ld bc, ${s.ENEMY_ROCKET_SIZE * MAX_ENEMY_ROCKETS}
        ldir
${update ? `        ld b, ${UPDATES}
steps:  push bc
        ld hl, flying
        ld ix, craft
        ld de, field
        ld bc, goods
        call enemyrocket_update_all
        pop bc
        djnz steps` : ''}
        pop bc
        djnz again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
      result: ['H_SCRATCH', 1],
    };
  }), { includes: [...includes, 'platform/screen.asm'] });
  const each = results.map(([frames]) => (frames * FRAME) / RUNS);
  results.forEach(([frames], i) => {
    const per = i ? (each[i] - each[0]) / UPDATES : 0;
    t.diagnostic(`${tries[i][0]}: ${frames} frames${i ? `, about ${per.toFixed(0)} T-states an update` : ''}`);
  });
  const worst = Math.max(...each.slice(1).map((value) => (value - each[0]) / UPDATES));
  assert.ok(worst < FRAME / 4, `2 enemy rockets took ${worst.toFixed(0)} T-states an update`);
});
