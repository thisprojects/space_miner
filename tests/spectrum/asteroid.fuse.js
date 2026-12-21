// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import {
  createAsteroids, spawnAsteroid, updateAsteroids, damageAsteroid,
} from '../../js/game/asteroid.js';
import { Random } from '../../js/game/random.js';
import { createRockets } from '../../js/game/rocket.js';
import * as s from '../../js/game/structs.js';
import { MAX_ASTEROIDS, MAX_ROCKETS, MAX_ORE, MAX_EXPLOSIONS, SAFE_UPDATES } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm',
  'game/random.asm', 'game/motion.asm', 'game/asteroid.asm',
];
// What game.asm needs, besides what `includes` has.
const GAME_MODULES = ['game/pool.asm', 'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm', 'game/ore.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm', 'game/debris.asm', 'game/damage.asm', 'game/enemyrocket.asm', 'game/turret.asm', 'game/turret-tables.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/stats.asm', 'game/state.asm', 'game/mothership.asm', 'game/menu.asm', 'game/buildings.asm', 'game/shop.asm', 'game/input.asm', 'game/tally.asm', 'game/map.asm', 'game/game.asm', '../tests/spectrum/password-stubs.asm'].filter((name) => !includes.includes(name));
const BANKED = ['game/enemyrocket.asm', 'game/turret.asm', 'game/turret-tables.asm', 'game/buildings.asm', 'game/mothership.asm'];
const POOL = MAX_ASTEROIDS * s.AST_SIZE;

// Spawns at each place in turn, then updates the pool `updates` times. `out` takes the carry
// of each spawn: 1 if the pool was full.
function scenario(name, seed, places, updates, pool = new Uint8Array(POOL)) {
  return {
    name,
    records: { pool, random: new Uint8Array(2), out: new Uint8Array(places.length) },
    code: (at) => `
        LOCAL t_spawn, t_update, t_over, t_data, t_slot, t_done, t_run
        ld hl, ${at.random}
        ld de, ${seed}
        call random_seed
        ld hl, ${at.out}
        ld (t_slot), hl
        jp t_over
t_data: DEFB ${places.flat().join(', ') || 0}
t_slot: DEFW 0
t_over:
        ld hl, t_data
        ld a, ${places.length}
        or a
        jr z, t_run
t_spawn:
        push af
        ld b, (hl)
        inc hl
        ld c, (hl)
        inc hl
        push hl
        ld hl, ${at.pool}
        ld de, ${at.random}
        call asteroid_spawn
        ld a, 0
        rla                             ; the carry: 1 if the pool was full
        ld hl, (t_slot)
        ld (hl), a
        inc hl
        ld (t_slot), hl
        pop hl
        pop af
        dec a
        jr nz, t_spawn
t_run:
        ld b, ${updates}
        ld a, b
        or a
        jr z, t_done
t_update:
        push bc
        ld hl, ${at.pool}
        call asteroid_update_all
        pop bc
        djnz t_update
t_done:`,
    js: (records) => {
      const random = new Random(records.random, 0);
      random.seed(seed);
      const asteroids = createAsteroids();
      asteroids.bytes.set(records.pool);
      places.forEach(([x, y], i) => {
        records.out[i] = spawnAsteroid(asteroids, random, x, y) ? 0 : 1;
      });
      for (let i = 0; i < updates; i++) updateAsteroids(asteroids);
      records.pool.set(asteroids.bytes);
    },
  };
}

const spread = (count) => Array.from({ length: count }, (_, i) => [(i * 53 + 20) & 255, (i * 37) % 160]);

test('spawning gives the same asteroids as JavaScript for several seeds', { skip }, async () => {
  await compareRecords([1, 2, 1234, 0xace1, 0, 65535].map(
    (seed) => scenario(`seed ${seed}`, seed, spread(5), 0),
  ), { includes });
});

test('a full pool fails cleanly, without using random numbers', { skip }, async () => {
  await compareRecords([
    scenario('ten into eight', 7, spread(MAX_ASTEROIDS + 2), 0),
    scenario('into a pool with a gap', 9, spread(2), 0, (() => {
      const pool = new Uint8Array(POOL);
      for (let i = 0; i < MAX_ASTEROIDS; i++) pool[i * s.AST_SIZE] = i === 3 ? 0 : 1;
      return pool;
    })()),
  ], { includes });
});

test('drifting and turning match JavaScript, both ways round', { skip }, async () => {
  // Enough seeds for the spin to go both ways and the periods to differ, and long enough for
  // every turn and wrap.
  await compareRecords([3, 5, 8, 13, 21].map(
    (seed) => scenario(`seed ${seed} for 200 updates`, seed, spread(MAX_ASTEROIDS), 200),
  ).concat(scenario('one update', 4, spread(8), 1)), { includes });
});

// The loop of main.asm with three whole asteroids and the ship: it must keep to 25 a second.
// Frames taken by 100 updates of that loop with `count` rockets in flight, which never reach
// anything: they are put back each update, so they always fly.
async function hundredUpdates(count, ringCount = 0, laserOn = true, crash = false, oreCount = 0) {
  const lode = new Uint8Array(MAX_ORE * s.ORE_SIZE);
  for (let i = 0; i < oreCount; i++) {
    lode[i * s.ORE_SIZE + s.ORE_FLAGS] = 1;
    lode[i * s.ORE_SIZE + s.ORE_X + 1] = 20 + i * 25;
    lode[i * s.ORE_SIZE + s.ORE_Y + 1] = 30 + (i % 3) * 40;
    lode[i * s.ORE_SIZE + s.ORE_TYPE] = i & 3;
    lode[i * s.ORE_SIZE + s.ORE_TIMER] = 200;
  }
  const flying = createRockets();
  for (let i = 0; i < MAX_ROCKETS; i++) {
    flying.records[i].set8(s.ROCKET_FLAGS, i < count ? 1 : 0);
    flying.records[i].aim(10, 10 + i * 8, 250, 14 + i * 8);
  }
  const [[frames]] = await runZ80([{
    code: `        LOCAL again, over, craft, keys, shown, held, field, place, next_one, draw, none, beam, volley, stones, loose, dart, dart_none, rings, ring, ring_none, pieces, hold, lode, lode_none
        jp over
craft:  DEFS ${s.SHIP_SIZE}
keys:   DEFS 2
shown:  DEFS ${s.STATS_SIZE}
held:   DEFS ${s.CARGO_SIZE}
field:  DEFS ${POOL}
dice:   DEFS 2
place:  DEFB 30, 30, 220, 40, 60, 130
beam:   DEFB ${laserOn ? 3 : 2}, 100, 60, 0
volley: DEFB ${[...flying.bytes].join(', ')}
stones: DEFS ${s.ROCKET_SIZE * MAX_ROCKETS}
loose:  DEFB ${[...lode].join(', ')}
rings:  DEFB ${ringCount > 0 ? 1 : 0}, 60, 40, 1, 0, 0, 0, 0, ${ringCount > 1 ? 1 : 0}, 190, 120, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
pieces: DEFB ${crash ? 1 : 0}, 128, 80, 5
hold:   DEFS ${s.CARGO_SIZE}
over:
        call screen_init
        call input_init
        ld ix, craft
        call ship_reset
        ld hl, shown
        call stats_reset
        call panel_reset
        ld hl, dice
        ld de, 1234
        call random_seed
        ld hl, place
        ld a, 3
next_one:
        push af
        ld b, (hl)
        inc hl
        ld c, (hl)
        inc hl
        push hl
        ld hl, field
        ld de, dice
        call asteroid_spawn
        pop hl
        pop af
        dec a
        jr nz, next_one
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, 100
again:  push bc
        ld hl, keys
        call input_read
        ld a, 9
        ld (keys), a
        ld ix, beam
        ld hl, keys
        ld de, craft
        call laser_update
        ld ix, craft
        ld hl, keys
        ld a, 1
        call ship_update
        ld hl, field
        call asteroid_update_all
        ${crash ? `ld a, ${SAFE_UPDATES}
        ld (craft + ${s.SHIP_SAFE}), a      ; flashing all the time: the worst case` : ''}
        ld ix, craft
        ld hl, field
        ld de, hold
        ld bc, ore
        ld iy, random
        call damage_collide_ship
        ld hl, volley
        ld de, stones
        ld bc, ${s.ROCKET_SIZE * MAX_ROCKETS}
        ldir
        ld a, 4
        ld hl, stones
        ld de, field
        ld bc, loose
        call rocket_update_all
        ld ix, craft
        ld hl, shown
        call game_show_ship
        call screen_erase
        ld hl, field
        ld b, ${MAX_ASTEROIDS}
draw:   bit 0, (hl)
        jr z, none
        push hl
        push bc
        push hl
        pop ix
        call render_asteroid
        pop bc
        pop hl
none:   ld de, ${s.AST_SIZE}
        add hl, de
        djnz draw
        ld hl, loose
        ld b, ${MAX_ORE}
lode:   bit 0, (hl)
        jr z, lode_none
        push hl
        push bc
        push hl
        pop ix
        call render_ore
        pop bc
        pop hl
lode_none:
        ld de, ${s.ORE_SIZE}
        add hl, de
        djnz lode
        ld ix, craft
        call render_ship
        ld ix, pieces
        call render_debris
        ld ix, beam
        ld a, 1
        call render_target${ringCount > 0 ? '_cross' : ''}
        ld hl, rings                    ; two rings at once, which two rockets can make
        ld b, ${MAX_EXPLOSIONS}
ring:   bit 0, (hl)
        jr z, ring_none
        push hl
        push bc
        push hl
        pop ix
        call render_explosion
        pop bc
        pop hl
ring_none:
        ld de, ${s.EXPLOSION_SIZE}
        add hl, de
        djnz ring
        ld hl, stones
        ld b, ${MAX_ROCKETS}
dart:   bit 0, (hl)
        jr z, dart_none
        push hl
        push bc
        push hl
        pop ix
        call render_rocket
        pop bc
        pop hl
dart_none:
        ld de, ${s.ROCKET_SIZE}
        add hl, de
        djnz dart
        ld c, 0                         ; no bar flashing
        ld hl, shown
        ld de, held
        call panel_update
        call screen_swap
        pop bc
        dec b
        jp nz, again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  }], {
    includes: [...includes, 'platform/screen.asm', 'platform/line.asm', 'platform/render.asm',
      'platform/input.asm', 'platform/text.asm', 'platform/font.asm', 'platform/panel.asm',
      // The banked modules are in bank 0, through the game's stubs, as there is no room for them here.
      ...GAME_MODULES.filter((name) => !BANKED.includes(name)), 'banks.asm', 'platform/bank.asm', 'platform/bank-entries.asm',
      'platform/bank-entries-slow.asm', 'game/buildings-data.asm', 'game/mothership-pay.asm',
      '../tests/spectrum/game-records.asm', '../tests/spectrum/scout-tables.asm'],
    banks: true,
    slowBlock: true, // the whole game no longer fits in bank 2 with the slow code in it
  });
  return frames;
}

test('flying with the laser on and every rocket in flight runs at 25 updates a second', { skip }, async (t) => {
  const frames = await hundredUpdates(MAX_ROCKETS);
  t.diagnostic(`100 updates took ${frames} frames`);
  assert.equal(frames, 200);
});

// The target's ring is left out while a ring shows, which is what makes this nearly fit: it
// is right at the limit (about 201 frames: one late update in a hundred).
test('with the laser on, both rockets in flight and two rings runs at 25 updates a second', { skip }, async (t) => {
  const frames = await hundredUpdates(MAX_ROCKETS, 2, true);
  t.diagnostic(`100 updates took ${frames} frames`);
  assert.ok(frames >= 200 && frames <= 205, `${frames}: right at the limit, a late update or so`);
});

// Not a pass or fail: the worst moment, a crash while firing, with the ship flashing and the
// debris flying as well.
test('a crash while firing, with the flash and the debris', { skip }, async (t) => {
  const real = (frames) => (frames < 100 ? frames + 256 : frames);
  t.diagnostic(`laser on, 2 rockets, 2 rings, crash: ${real(await hundredUpdates(MAX_ROCKETS, 2, true, true))} frames`);
  t.diagnostic(`laser off, 2 rockets, 2 rings, crash: ${real(await hundredUpdates(MAX_ROCKETS, 2, false, true))} frames`);
  t.diagnostic(`laser on, 2 rockets, 2 rings, crash, 8 pieces of ore: ${real(await hundredUpdates(MAX_ROCKETS, 2, true, true, MAX_ORE))} frames`);
  for (const pieces of [1, 2, 4]) {
    t.diagnostic(`laser on, no rockets, ${pieces} pieces of ore: ${real(await hundredUpdates(0, 0, true, false, pieces))} frames`);
    t.diagnostic(`laser off, no rockets, ${pieces} pieces of ore: ${real(await hundredUpdates(0, 0, false, false, pieces))} frames`);
  }
  t.diagnostic(`laser on, no rockets, 8 pieces of ore: ${real(await hundredUpdates(0, 0, true, false, MAX_ORE))} frames`);
  t.diagnostic(`laser on, no rockets, crash: ${real(await hundredUpdates(0, 0, true, true))} frames`);
});

// Every hit on an asteroid with each mask: 16 pools, one for each mask of quarters hit, so
// every outcome is tried (nothing, a quarter off, a split, gone).
function breaking(name, mask, angle, filler) {
  const pools = new Uint8Array(16 * POOL);
  for (let hit = 0; hit < 16; hit++) {
    const pool = createAsteroids();
    pool.bytes.set(filler(hit));
    const one = pool.records[0];
    one.set8(s.AST_FLAGS, 1);
    one.set8(s.AST_MASK, mask);
    one.set8(s.AST_ANGLE, angle);
    one.set16(s.AST_DX, 0x0123 * (hit + 1));
    one.set16(s.AST_DY, -0x0077 * (hit + 2));
    one.set8(s.AST_SPIN_STEP, 31);
    one.set8(s.AST_SPIN_PERIOD, 5);
    pools.set(pool.bytes, hit * POOL);
  }
  return {
    name,
    records: { pools, out: new Uint8Array(16) },
    code: (at) => `
        LOCAL t_next, t_hit
        ld ix, ${at.pools}
        ld hl, ${at.pools}
        ld de, ${at.out}
        ld b, 16
        ld a, 0
        ld (t_hit), a
        jr t_next
t_hit:  DEFB 0
t_next:
        push bc
        push de
        push hl
        push hl
        pop ix
        ld a, (t_hit)
        call asteroid_damage
        pop hl
        pop de
        ld (de), a
        inc de
        ld bc, ${POOL}
        add hl, bc
        ld a, (t_hit)
        inc a
        ld (t_hit), a
        pop bc
        djnz t_next`,
    js: (records) => {
      for (let hit = 0; hit < 16; hit++) {
        const pool = createAsteroids();
        pool.bytes.set(records.pools.subarray(hit * POOL, (hit + 1) * POOL));
        records.out[hit] = damageAsteroid(pool, pool.records[0], hit);
        records.pools.set(pool.bytes, hit * POOL);
      }
    },
  };
}

const crowd = (gap) => (hit) => {
  const pool = new Uint8Array(POOL);
  for (let i = 1; i < MAX_ASTEROIDS; i++) {
    if (i === gap) continue;
    pool[i * s.AST_SIZE] = 1;
    pool[i * s.AST_SIZE + s.AST_MASK] = 15;
    pool[i * s.AST_SIZE + s.AST_DX] = hit;
  }
  return pool;
};

test('breaking and splitting match JavaScript for every mask and hit', { skip }, async () => {
  const masks = Array.from({ length: 15 }, (_, i) => i + 1);
  await compareRecords([
    ...masks.flatMap((mask) => [5, 22].map(
      (angle) => breaking(`mask ${mask}, angle ${angle}`, mask, angle, () => new Uint8Array(POOL)),
    )),
    ...masks.map((mask) => breaking(`mask ${mask}, a full pool`, mask, 5, crowd(-1))),
    ...masks.map((mask) => breaking(`mask ${mask}, a gap at 5`, mask, 9, crowd(5))),
  ], { includes });
});
