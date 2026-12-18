// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { createRockets, launchRocket, updateRockets, Rocket } from '../../js/game/rocket.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { createOre } from '../../js/game/ore.js';
import { Laser } from '../../js/game/laser.js';
import { Ship } from '../../js/game/ship.js';
import * as s from '../../js/game/structs.js';
import { MAX_ROCKETS, PLAYFIELD_HEIGHT } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', '../tests/spectrum/scout.asm', 'game/bcd.asm', 'game/rocket.asm',
];

let seed = 777;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// Where the ship is, and where it aims: edges and corners, then at random.
const EDGE = [0, 1, 2, 79, 80, 81, 127, 128, 129, 158, 159];
function aims(count) {
  const list = [];
  for (const [x, y] of [[128, 80], [0, 0], [255, 159], [3, 157], [252, 2]]) {
    for (const mx of [0, 1, 100, 127, 128, 129, 200, 255]) {
      for (const my of [0, 5, 79, 80, 81, 150, 159]) list.push([x, y, mx, my]);
    }
  }
  while (list.length < count) list.push([random(256), random(160), random(256), random(160)]);
  return list.slice(0, count);
}

test('every path to the mark is set as in JavaScript, across the edges too', { skip }, async () => {
  const all = [...aims(175), ...aims(1000).slice(500, 600)];
  const cases = [];
  for (let at = 0; at < all.length; at += 60) {
    const list = all.slice(at, at + 60);
    const range = [90, 127, 30, 1][(at / 60) % 4];
    cases.push({
      name: `aims ${at} to ${at + list.length}, range ${range}`,
      records: {
        points: Uint8Array.from(list.flat()),
        rockets: new Uint8Array(list.length * s.ROCKET_SIZE),
      },
      code: (a) => `
        LOCAL t_next
        ld hl, ${a.points}
        ld ix, ${a.rockets}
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
        ld a, ${range}
        call rocket_aim
        ld de, ${s.ROCKET_SIZE}
        add ix, de
        pop hl
        ld de, 4
        add hl, de
        pop af
        dec a
        jr nz, t_next`,
      js: (records) => {
        list.forEach(([x, y, mx, my], i) => {
          new Rocket(records.rockets, i * s.ROCKET_SIZE).aim(x, y, mx, my, range);
        });
      },
    });
  }
  await compareRecords(cases, { includes });
});

// Rockets from the ship at marks, flying among asteroids and ore.
function flight(name, ship, updates, speed = 4, range = 90) {
  const rockets = createRockets();
  const asteroids = createAsteroids();
  const ore = createOre();
  const centres = [];
  for (let i = 0; i < 5; i++) {
    const a = asteroids.records[i];
    a.set8(s.AST_FLAGS, 1);
    a.set16(s.AST_X, random(256) << 8);
    a.set16(s.AST_Y, random(160) << 8);
    a.set8(s.AST_ANGLE, random(32));
    a.set8(s.AST_MASK, [15, 15, 5, 7, 10][i]);
    centres.push([a.x, a.y]);
  }
  for (let i = 0; i < 3; i++) {
    const piece = ore.records[i * 2];
    piece.set8(s.ORE_FLAGS, 1);
    piece.set16(s.ORE_X, random(256) << 8);
    piece.set16(s.ORE_Y, random(160) << 8);
    centres.push([piece.x, piece.y]);
  }
  for (let i = 0; i < MAX_ROCKETS; i++) {
    const rocket = rockets.records[i];
    rocket.set8(s.ROCKET_FLAGS, 1);
    // Half at something, half anywhere.
    const [cx, cy] = i < 2 ? centres[random(centres.length)] : [random(256), random(160)];
    rocket.aim(ship[0], ship[1], (cx + random(5) - 2) & 255, (cy + random(5) - 2 + 160) % 160, range);
  }
  return {
    name: `${name}, ${updates} updates, speed ${speed}, range ${range}`,
    records: {
      rockets: rockets.bytes, asteroids: asteroids.bytes, ore: ore.bytes, fate: new Uint8Array(12),
    },
    code: (a) => `
        LOCAL t_round, t_slot, t_skip, t_n, t_start
        jr t_start
t_n:    DEFB 0
t_start:
        ld a, 1
        ld (t_n), a
t_round:
        ld a, ${speed}
        ld hl, ${a.rockets}
        ld de, ${a.asteroids}
        ld bc, ${a.ore}
        call rocket_update_all
        ld ix, ${a.rockets}             ; note when and where each went off
        ld hl, ${a.fate}
        ld b, ${MAX_ROCKETS}
t_slot:
        ld a, (ix + 0)
        and 5                           ; active and exploded
        cp 5
        jr nz, t_skip
        ld a, (hl)
        or a
        jr nz, t_skip
        ld a, (t_n)
        ld (hl), a
        inc hl
        ld a, (ix + ${s.ROCKET_X})
        ld (hl), a
        inc hl
        ld a, (ix + ${s.ROCKET_Y})
        ld (hl), a
        dec hl
        dec hl
t_skip:
        inc hl
        inc hl
        inc hl
        ld de, ${s.ROCKET_SIZE}
        add ix, de
        djnz t_slot
        ld a, (t_n)
        inc a
        ld (t_n), a
        cp ${updates + 1}
        jp nz, t_round`,
    js: (records) => {
      const r = createRockets();
      const a = createAsteroids();
      const o = createOre();
      r.bytes.set(records.rockets);
      a.bytes.set(records.asteroids);
      o.bytes.set(records.ore);
      for (let n = 1; n <= updates; n++) {
        updateRockets(r, a, o, speed);
        for (let i = 0; i < MAX_ROCKETS; i++) {
          const rocket = r.records[i];
          if (rocket.active && rocket.exploded && records.fate[i * 3] === 0) {
            records.fate[i * 3] = n;
            records.fate[i * 3 + 1] = rocket.x;
            records.fate[i * 3 + 2] = rocket.y;
          }
        }
      }
      records.rockets.set(r.bytes);
    },
  };
}

test('rockets fly, strike and go off as in JavaScript', { skip }, async () => {
  const cases = [];
  for (const ship of [[128, 80], [250, 155], [3, 3], [128, 2], [5, 80]]) {
    for (let i = 0; i < 8; i++) cases.push(flight(`from ${ship}`, ship, 45));
  }
  cases.push(flight('part way', [128, 80], 3), flight('part way', [100, 100], 7));
  await compareRecords(cases, { includes });
});

// Every speed a ship's rocket can have, and every range up to the most (the fuel is in half
// pixels, so 127 is a whole byte less one): the pre-filter's reach moves with the speed.
test('rockets of every speed and range fly as in JavaScript', { skip }, async () => {
  const cases = [];
  for (const speed of [1, 2, 3, 5, 6, 7]) {
    for (const ship of [[128, 80], [250, 155], [3, 3]]) {
      for (let i = 0; i < 4; i++) cases.push(flight(`from ${ship}`, ship, 40, speed, [127, 30, 90, 1][i]));
    }
  }
  await compareRecords(cases, { includes });
});

test('launching needs a live ship, a mark and a free rocket', { skip }, async () => {
  const ship = (x, y, active) => {
    const record = new Ship(new Uint8Array(s.SHIP_SIZE), 0);
    record.set16(s.SHIP_X, x << 8);
    record.set16(s.SHIP_Y, y << 8);
    record.set8(s.SHIP_FLAGS, active ? 1 : 0);
    return record.bytes;
  };
  const pool = (busy) => {
    const rockets = createRockets();
    busy.forEach((i) => rockets.records[i].set8(s.ROCKET_FLAGS, 1));
    return rockets.bytes;
  };
  const tries = [];
  for (const active of [true, false]) {
    for (const flags of [3, 2, 0, 1]) {
      for (const busy of [[], [0], [1], [0, 1]]) {
        tries.push([ship(40, 100, active), Uint8Array.of(flags, 200, 20, 0), pool(busy)]);
      }
    }
  }
  tries.push([ship(250, 155, true), Uint8Array.of(3, 4, 6, 0), pool([])]);
  await compareRecords(tries.map(([craft, beam, rockets], i) => ({
    name: `launch ${i}`,
    records: { craft, beam, rockets },
    code: (a) => `
        ld a, ${[90, 127, 40][i % 3]}
        ld ix, ${a.craft}
        ld de, ${a.beam}
        ld hl, ${a.rockets}
        call rocket_launch`,
    js: (records) => {
      const r = createRockets();
      r.bytes.set(records.rockets);
      launchRocket(r, new Ship(records.craft, 0), new Laser(records.beam, 0), [90, 127, 40][i % 3]);
      records.rockets.set(r.bytes);
    },
  })), { includes });
});

// All the rockets in flight, none about to hit anything, among full pools: every pixel of every
// rocket is checked against every asteroid and piece of ore. Timed with the frame counter, with
// the cost of putting the rockets back each time taken off.
test('T-states for the rockets in flight among asteroids and ore', { skip }, async (t) => {
  const FRAME = 70908;
  const RUNS = 64;
  const scene = (asteroidCount, oreCount) => {
    const rockets = createRockets();
    for (let i = 0; i < MAX_ROCKETS; i++) {
      rockets.records[i].set8(s.ROCKET_FLAGS, 1);
      rockets.records[i].aim(10, 10 + i * 8, 250, 14 + i * 8);
    }
    const asteroids = createAsteroids();
    for (let i = 0; i < asteroidCount; i++) {
      asteroids.records[i].set8(s.AST_FLAGS, 1);
      asteroids.records[i].set16(s.AST_X, (20 + i * 30) << 8);
      asteroids.records[i].set16(s.AST_Y, (110 + (i & 1) * 25) << 8);
      asteroids.records[i].set8(s.AST_MASK, 15);
    }
    const ore = createOre();
    for (let i = 0; i < oreCount; i++) {
      ore.records[i].set8(s.ORE_FLAGS, 1);
      ore.records[i].set16(s.ORE_X, (30 + i * 25) << 8);
      ore.records[i].set16(s.ORE_Y, 130 << 8);
    }
    return [rockets.bytes, asteroids.bytes, ore.bytes];
  };
  const tries = [['only putting the rockets back', 0, 0, false], ['3 asteroids, 3 ore', 3, 3, true],
    ['8 asteroids, 8 ore', 8, 8, true],
    // the Fighter's rocket at the top speed, which checks 7 pixels an update to the Scout's 4
    ['3 asteroids, 3 ore, speed 7', 3, 3, true, 7], ['3 asteroids, 8 ore, speed 7', 3, 8, true, 7],
    ['3 asteroids, 8 ore, speed 4', 3, 8, true, 4]];
  const results = await runZ80(tries.map(([, asteroidCount, oreCount, update, speed = 4]) => {
    const [rockets, asteroids, ore] = scene(asteroidCount, oreCount);
    return {
      code: `        LOCAL again, over, template, field, stones, loose
        jp over
template: DEFB ${[...rockets].join(', ')}
field:  DEFB ${[...asteroids].join(', ')}
loose:  DEFB ${[...ore].join(', ')}
stones: DEFS ${s.ROCKET_SIZE * MAX_ROCKETS}
over:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, ${RUNS}
again:  push bc
        ld hl, template
        ld de, stones
        ld bc, ${s.ROCKET_SIZE * MAX_ROCKETS}
        ldir
${update ? `        ld a, ${speed}
        ld hl, stones
        ld de, field
        ld bc, loose
        call rocket_update_all` : ''}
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
    t.diagnostic(`${tries[i][0]}: ${frames} frames, about ${each[i].toFixed(0)} T-states${i ? `, ${(each[i] - each[0]).toFixed(0)} more than the copy` : ''}`);
  });
  assert.ok(each[2] - each[0] < FRAME, 'the rockets must take less than half an update');
  assert.ok(each[tries.length - 3] - each[0] < FRAME, 'and at speed 7, with 2 rockets, less than half an update');
});
