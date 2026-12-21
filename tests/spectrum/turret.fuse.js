// Runs in Fuse: npm run test:spectrum
// A turret (z80/game/turret.asm) against js/game/turret.js, and the player's rockets striking one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import {
  createTurrets, placeTurret, updateTurrets, blastTurrets, collideTurrets, arriveTurrets,
} from '../../js/game/turret.js';
import { createEnemyRockets } from '../../js/game/enemyrocket.js';
import { createRockets, updateRockets } from '../../js/game/rocket.js';
import { createExplosions } from '../../js/game/explosion.js';
import { createAsteroids } from '../../js/game/asteroid.js';
import { createOre, Cargo } from '../../js/game/ore.js';
import { Ship } from '../../js/game/ship.js';
import { Random } from '../../js/game/random.js';
import { Zone } from '../../js/game/zone.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm', 'game/bcd.asm',
  'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', '../tests/spectrum/scout.asm', 'game/ship.asm', 'game/input.asm', 'game/damage.asm',
  'game/debris.asm', 'game/explosion.asm', 'game/rocket.asm', 'game/enemyrocket.asm', 'game/turret.asm', 'game/turret-tables.asm',
];

let seed = 8181;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

function shipAt(x, y, safe = 0) {
  const ship = new Ship();
  ship.reset();
  ship.set16(s.SHIP_X, (x << 8) | 0x40);
  ship.set16(s.SHIP_Y, (y << 8) | 0x40);
  ship.set8(s.SHIP_SAFE, safe);
  return ship;
}

// Two turrets, their timers and hits as given.
function turretsAt(places, timer, hits = 2) {
  const turrets = createTurrets();
  for (const [x, y] of places) {
    const turret = placeTurret(turrets, x, y);
    turret.set8(s.TURRET_TIMER, timer);
    turret.set8(s.TURRET_HITS, hits);
  }
  return turrets;
}

// `updates` updates of two turrets and a ship. With `clear`, the rockets fired are taken away
// after each, so that they keep firing; without, the pool fills.
function firing(name, craft, places, updates, clear, dead = false) {
  const ship = shipAt(...craft);
  if (dead) ship.set8(s.SHIP_FLAGS, 0);
  const generator = new Random();
  generator.seed(1 + random(60000));
  return {
    name,
    records: {
      ship: ship.bytes, turrets: turretsAt(places, random(5)).bytes, shots: createEnemyRockets().bytes, random: generator.bytes,
    },
    code: (a) => `
        LOCAL t_round, t_start, t_n
        jr t_start
t_n:    DEFB 0
t_start:
        xor a
        ld (t_n), a
t_round:
        ld hl, ${a.turrets}
        ld ix, ${a.ship}
        ld de, ${a.shots}
        ld bc, ${a.random}
        call turret_update_all${clear ? `
        xor a
        ld (${a.shots}), a
        ld (${a.shots + s.ENEMY_ROCKET_SIZE}), a` : ''}
        ld a, (t_n)
        inc a
        ld (t_n), a
        cp ${updates}
        jp nz, t_round`,
    js: (records) => {
      const turrets = createTurrets();
      const shots = createEnemyRockets();
      turrets.bytes.set(records.turrets);
      shots.bytes.set(records.shots);
      const state = new Random();
      state.bytes.set(records.random);
      for (let n = 0; n < updates; n++) {
        updateTurrets(turrets, new Ship(records.ship, 0), shots, state);
        if (clear) shots.clear();
      }
      records.turrets.set(turrets.bytes);
      records.shots.set(shots.bytes);
      records.random.set(state.bytes);
    },
  };
}

test('turrets aim, wait and fire with the same jitter as JavaScript', { skip }, async () => {
  const cases = [];
  const places = [[40, 40], [216, 120]];
  for (const craft of [[60, 50], [200, 100], [128, 80], [250, 5], [3, 150], [120, 40], [217, 41], [39, 120]]) {
    cases.push(firing(`ship ${craft}`, craft, places, 200, true));
  }
  cases.push(firing('the pool fills', [60, 50], places, 255, false));
  cases.push(firing('out of range', [128, 80], [[0, 0]], 120, true));
  cases.push(firing('no ship', [60, 50], places, 100, true, true));
  await compareRecords(cases, { includes });
});

test('a rocket gone off on or by a turret takes a hit, as in JavaScript, and the last one rings', { skip }, async () => {
  const cases = [];
  for (let n = 0; n < 40; n++) {
    const places = [[random(256), random(160)], [random(256), random(160)]];
    const turrets = turretsAt(places, 10, 1 + random(2));
    const rockets = createRockets();
    for (let i = 0; i < 2; i++) {
      const rocket = rockets.allocate();
      const [x, y] = places[random(2)];
      rocket.set8(s.ROCKET_X, (x + random(36) - 18) & 255);
      rocket.set8(s.ROCKET_Y, (y + random(36) - 18 + 160) % 160);
      if (random(5)) rocket.explode();
    }
    const size = random(4);
    cases.push({
      name: `scene ${n}, size ${size}`,
      records: { turrets: turrets.bytes, rockets: rockets.bytes, explosions: createExplosions().bytes },
      code: (a) => `
        ld hl, ${a.turrets}
        ld de, ${a.rockets}
        ld bc, ${a.explosions}
        ld a, ${size}
        call turret_blast_all`,
      js: (records) => {
        const pool = createTurrets();
        const shots = createRockets();
        const rings = createExplosions();
        pool.bytes.set(records.turrets);
        shots.bytes.set(records.rockets);
        blastTurrets(pool, shots, rings, size);
        records.turrets.set(pool.bytes);
        records.explosions.set(rings.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('flying into a turret hurts the ship as in JavaScript, unless it is safe or lost', { skip }, async () => {
  const cases = [];
  for (const [dx, dy, safe, dead] of [[0, 0], [12, 0], [13, 0], [-12, 12], [0, -13], [5, 5, 3], [5, 5, 0, true]]) {
    const ship = shipAt((6 + dx + 256) % 256, (80 + dy) % 160, safe ?? 0);
    if (dead) ship.set8(s.SHIP_FLAGS, 0);
    const cargo = new Cargo();
    cargo.add(1);
    cargo.add(2);
    cases.push({
      name: `${dx}, ${dy}, safe ${safe ?? 0}${dead ? ', lost' : ''}`,
      records: {
        ship: ship.bytes, cargo: cargo.bytes, turrets: turretsAt([[6, 80]], 0).bytes, out: new Uint8Array(1),
      },
      code: (a) => `
        ld hl, ${a.turrets}
        ld ix, ${a.ship}
        ld de, ${a.cargo}
        call turret_collide_all
        ld a, 0
        rla
        ld (${a.out}), a`,
      js: (records) => {
        const pool = createTurrets();
        pool.bytes.set(records.turrets);
        records.out[0] = collideTurrets(new Ship(records.ship, 0), pool, new Cargo(records.cargo, 0)) ? 1 : 0;
      },
    });
  }
  await compareRecords(cases, { includes });
});

test('a turret is placed on the grid as in JavaScript, and a third finds no room', { skip }, async () => {
  const off = [[0, 0], [255, 159], [247, 154], [96, 5], [103, 6], [246, 153], [254, 7]];
  await compareRecords(off.map(([x, y]) => ({
    name: `at ${x}, ${y}`,
    records: { turrets: createTurrets().bytes },
    code: (a) => `
        ld hl, ${a.turrets}
        ld bc, ${(x << 8) | y}
        call turret_place`,
    js: (records) => {
      const pool = createTurrets();
      placeTurret(pool, x, y);
      records.turrets.set(pool.bytes);
    },
  })).concat([{
    name: 'three',
    records: { turrets: createTurrets().bytes },
    code: (a) => [[10, 20], [200, 150], [90, 90]].map(([x, y]) => `
        ld hl, ${a.turrets}
        ld bc, ${(x << 8) | y}
        call turret_place`).join(''),
    js: (records) => {
      const pool = createTurrets();
      placeTurret(pool, 10, 20);
      placeTurret(pool, 200, 150);
      placeTurret(pool, 90, 90);
      records.turrets.set(pool.bytes);
    },
  }]), { includes });
});

test('the player\'s rocket goes off on a turret in its way, as in JavaScript', { skip }, async () => {
  const cases = [];
  for (let n = 0; n < 30; n++) {
    const at = [random(256), random(160)];
    const turrets = turretsAt([at], 10);
    if (n % 5 === 4) turrets.clear(); // none: it flies on
    const rockets = createRockets();
    const [x, y] = [(at[0] + random(60) - 30 + 256) & 255, (at[1] + random(60) - 30 + 160) % 160];
    // mostly at the turret, sometimes past it
    rockets.allocate().aim(x, y, (at[0] + random(17) - 8 + 256) & 255, (at[1] + random(17) - 8 + 160) % 160);
    cases.push({
      name: `flight ${n}`,
      records: {
        turrets: turrets.bytes, rockets: rockets.bytes, asteroids: createAsteroids().bytes, ore: createOre().bytes,
      },
      code: (a) => `
        LOCAL t_next
        ld hl, ${a.turrets}
        ld (rocket_turret_pool), hl
        ld a, 12
t_next:
        push af
        ld hl, ${a.rockets}
        ld de, ${a.asteroids}
        ld bc, ${a.ore}
        ld a, 4
        call rocket_update_all
        pop af
        dec a
        jr nz, t_next
        ld hl, 0
        ld (rocket_turret_pool), hl`,
      js: (records) => {
        const pool = createTurrets();
        const shots = createRockets();
        pool.bytes.set(records.turrets);
        shots.bytes.set(records.rockets);
        for (let i = 0; i < 12; i++) updateRockets(shots, createAsteroids(), createOre(), 4, pool);
        records.rockets.set(shots.bytes);
      },
    });
  }
  await compareRecords(cases, { includes });
});

// Timed with the frame counter: an update of two turrets out of range (aim and count down), 1,024 times.
test('T-states for two turrets waiting', { skip }, async (t) => {
  const FRAME = 70908;
  const RUNS = 1024;
  const ship = shipAt(128, 80);
  const generator = new Random();
  const [frames] = await runZ80([{
    data: 64,
    code: `        LOCAL t_ship, t_turrets, t_shots, t_rnd, t_over, t_outer, t_inner
        jp t_over
t_ship:    DEFB ${Array.from(ship.bytes).join(', ')}
t_turrets: DEFB ${Array.from(turretsAt([[0, 0], [20, 10]], 200).bytes).join(', ')}
t_shots:   DEFS ${2 * s.ENEMY_ROCKET_SIZE}
t_rnd:     DEFB ${Array.from(generator.bytes).join(', ')}
t_over:
        ld a, 0x17
        ld (screen_port), a
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld c, ${RUNS / 256}
t_outer:
        ld b, 0
t_inner:
        push bc
        ld hl, t_turrets
        ld ix, t_ship
        ld de, t_shots
        ld bc, t_rnd
        call turret_update_all
        pop bc
        djnz t_inner
        dec c
        jr nz, t_outer
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  }], { includes: [...includes, 'platform/screen.asm'] });
  const each = (frames[0] * FRAME) / RUNS;
  t.diagnostic(`about ${each.toFixed(0)} T-states an update for two turrets`);
  assert.ok(each > 0 && each < 6000, `${each.toFixed(0)}`);
});

test('the turrets of each zone arrive as in JavaScript, at its places, with its hits, range and time', { skip }, async () => {
  const cases = [];
  for (let number = 0; number < 6; number++) {
    const zone = new Zone();
    zone.reset();
    zone.load(number);
    for (const [count, start] of [[zone.turrets, 1 + number], [2, 500 + number * 7], [2, 4000 + number], [1, 65535 - number]]) {
      const generator = new Random();
      generator.seed(start);
      cases.push({
        name: `zone ${number}, ${count}, seed ${start}`,
        records: { turrets: createTurrets().bytes, zone: zone.bytes, random: generator.bytes },
        code: (a) => `
        ld hl, ${a.turrets}
        ld ix, ${a.zone}
        ld de, ${a.random}
        ld a, ${number}
        ld b, ${count}
        call turret_arrive_all`,
        js: (records) => {
          const turrets = createTurrets();
          arriveTurrets(turrets, number, count, zone, generator);
          records.turrets.set(turrets.bytes);
          records.random.set(generator.bytes);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});
