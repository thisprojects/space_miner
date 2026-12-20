// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { near, inBlast, quarterAt, quartersWithin } from '../../js/game/collision.js';
import { Asteroid } from '../../js/game/asteroid.js';
import * as s from '../../js/game/structs.js';
import { PLAYFIELD_HEIGHT, BLAST_RADIUS, ASTEROID_HIT_RADIUS } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = ['game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/collision.asm'];
const REACH = 20; // points are tried this far each side of the middle: 41 x 41
const SIDE = 2 * REACH + 1;

function asteroid(x, y, angle, mask) {
  const record = new Asteroid(new Uint8Array(s.AST_SIZE), 0);
  record.set16(s.AST_X, x << 8);
  record.set16(s.AST_Y, y << 8);
  record.set8(s.AST_ANGLE, angle);
  record.set8(s.AST_MASK, mask);
  return record.bytes;
}

// Z80 which tries every point in a SIDE x SIDE square around (x, y), across the edges too, and
// stores `body`'s answer in A for each. `body` gets the point in B, C and the asteroid in IX.
const grid = (at, x, y, body) => `
        LOCAL row, column, fine, ok, t_x, t_y, t_rows, t_columns
        ld ix, ${at.ast}
        ld hl, ${at.out}
        ld a, ${(y - REACH + PLAYFIELD_HEIGHT) % PLAYFIELD_HEIGHT}
        ld (t_y), a
        ld a, ${SIDE}
        ld (t_rows), a
row:
        ld a, ${(x - REACH + 256) & 255}
        ld (t_x), a
        ld a, ${SIDE}
        ld (t_columns), a
column:
        push hl
        ld a, (t_x)
        ld b, a
        ld a, (t_y)
        ld c, a
${body}
        pop hl
        ld (hl), a
        inc hl
        ld a, (t_x)
        inc a
        ld (t_x), a
        ld a, (t_columns)
        dec a
        ld (t_columns), a
        jr nz, column
        ld a, (t_y)
        inc a
        cp ${PLAYFIELD_HEIGHT}
        jr nz, fine
        xor a
fine:
        ld (t_y), a
        ld a, (t_rows)
        dec a
        ld (t_rows), a
        jr nz, row
        jr ok
t_x:       DEFB 0
t_y:       DEFB 0
t_rows:    DEFB 0
t_columns: DEFB 0
ok:`;

const places = [[128, 80], [3, 4], [250, 155], [2, 158]];
const carry = '        ld a, 0\n        rla';

function scenarios(name, answer, bodyFor, shapes) {
  return places.flatMap(([x, y]) => shapes.map(([angle, mask]) => ({
    name: `${name} at ${x}, ${y}, angle ${angle}, mask ${mask}`,
    records: { ast: asteroid(x, y, angle, mask), out: new Uint8Array(SIDE * SIDE) },
    code: (at) => grid(at, x, y, bodyFor(x, y)),
    js: (records) => {
      const one = new Asteroid(records.ast, 0);
      let i = 0;
      for (let dy = 0; dy < SIDE; dy++) {
        for (let dx = 0; dx < SIDE; dx++) {
          const px = (x - REACH + dx) & 255;
          const py = (y - REACH + dy + PLAYFIELD_HEIGHT) % PLAYFIELD_HEIGHT;
          records.out[i++] = answer(one, x, y, px, py) & 255;
        }
      }
    },
  })));
}

test('near gives the same answer as JavaScript, on the radius and across edges', { skip }, async () => {
  const radii = [0, 1, 7, ASTEROID_HIT_RADIUS];
  await compareRecords(radii.flatMap((r) => scenarios(
    `near ${r}`,
    (a, x, y, px, py) => near(x, y, px, py, r) ? 1 : 0,
    (x, y) => `        ld d, b\n        ld e, c\n        ld b, ${x}\n        ld c, ${y}\n        ld h, ${r}\n        call collision_near\n${carry}`,
    [[0, 15]],
  )), { includes });
});

test('in a blast gives the same answer as JavaScript, for every size', { skip }, async () => {
  await compareRecords([0, 1, 2, 3].flatMap((size) => scenarios(
    `blast of size ${size}`,
    (a, x, y, px, py) => inBlast(x, y, px, py, size) ? 1 : 0,
    (x, y) => `        ld d, b\n        ld e, c\n        ld b, ${x}\n        ld c, ${y}\n        ld a, ${size}\n        call collision_in_blast\n${carry}`,
    [[0, 15]],
  )), { includes });
});

const SHAPES = [[0, 15], [5, 15], [10, 7], [15, 5], [20, 10], [25, 15], [31, 8], [13, 1]];

test('the quarter at a point matches JavaScript, at every angle', { skip }, async () => {
  await compareRecords(scenarios(
    'quarter at',
    (a, x, y, px, py) => quarterAt(a, px, py),
    () => '        call collision_quarter_at',
    SHAPES,
  ), { includes });
});

test('the quarters within a blast match JavaScript, for every size', { skip }, async () => {
  await compareRecords([0, 1, 2, 3].flatMap((size) => scenarios(
    `quarters within, size ${size}`,
    (a, x, y, px, py) => quartersWithin(a, px, py, size),
    () => `        ld a, ${size}\n        call collision_quarters_within`,
    SHAPES,
  )), { includes });
});

// Each call is timed with the frame counter, contention included: 4,096 of each, in a loop.
test('T-states for a miss and a hit', { skip }, async (t) => {
  const FRAME = 70908;
  const tries = [
    ['near, a miss', 'ld d, 200\n ld e, 150\n ld b, 10\n ld c, 10\n ld h, 14\n call collision_near'],
    ['near, a hit', 'ld d, 12\n ld e, 12\n ld b, 10\n ld c, 10\n ld h, 14\n call collision_near'],
    ['quarter at, a miss by the box', 'ld b, 200\n ld c, 150\n call collision_quarter_at'],
    ['quarter at, a hit', 'ld b, 130\n ld c, 78\n call collision_quarter_at'],
    ['quarters within, a miss', 'ld b, 10\n ld c, 10\n ld a, 1\n call collision_quarters_within'],
    ['quarters within, all four', 'ld b, 128\n ld c, 80\n ld a, 1\n call collision_quarters_within'],
  ];
  const results = await runZ80(tries.map(([, call]) => ({
    code: `        LOCAL again, over, rock, outer, count
        jp over
rock:   DEFB ${[...asteroid(128, 80, 3, 15)].join(', ')}
count:  DEFB 0
over:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld a, 16
        ld (count), a
outer:  ld b, 0
again:  push bc
        ld ix, rock
        ${call}
        pop bc
        djnz again
        ld hl, count
        dec (hl)
        jr nz, outer
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  })), { includes: [...includes, 'platform/screen.asm'] });
  results.forEach(([frames], i) => {
    const each = (frames * FRAME) / 4096; // with about 70 T-states of loop around each
    t.diagnostic(`${tries[i][0]}: ${frames} frames, about ${each.toFixed(0)} T-states`);
    assert.ok(frames > 0 && each < 5000, `${tries[i][0]}: ${each}`);
  });
});
