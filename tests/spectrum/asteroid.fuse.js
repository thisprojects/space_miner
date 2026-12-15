// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { createAsteroids, spawnAsteroid, updateAsteroids } from '../../js/game/asteroid.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';
import { MAX_ASTEROIDS } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/pool.asm',
  'game/random.asm', 'game/motion.asm', 'game/asteroid.asm',
];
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
test('flying among three asteroids runs at 25 updates a second', { skip }, async (t) => {
  const [[frames]] = await runZ80([{
    code: `        LOCAL again, over, craft, keys, shown, held, field, place, next_one, draw, none
        jp over
craft:  DEFS ${s.SHIP_SIZE}
keys:   DEFS 2
shown:  DEFS ${s.STATS_SIZE}
held:   DEFS ${s.CARGO_SIZE}
field:  DEFS ${POOL}
dice:   DEFS 2
place:  DEFB 30, 30, 220, 40, 60, 130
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
        ld ix, craft
        ld hl, keys
        xor a
        call ship_update
        ld hl, field
        call asteroid_update_all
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
        ld ix, craft
        call render_ship
        ld hl, shown
        ld de, held
        call panel_update
        call screen_swap
        pop bc
        djnz again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  }], {
    includes: [...includes, 'game/input.asm', 'game/ship.asm', 'platform/screen.asm',
      'platform/line.asm', 'platform/render.asm', 'platform/input.asm', 'platform/text.asm',
      'platform/font.asm', 'platform/panel.asm', 'game/bcd.asm', 'game/level.asm',
      'game/stats.asm', 'game/game.asm'],
  });
  t.diagnostic(`100 updates took ${frames} frames`);
  assert.equal(frames, 200);
});
