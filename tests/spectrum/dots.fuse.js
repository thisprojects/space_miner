// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen, MAX_DOTS, MAX_TINTS, RED, WHITE } from '../../js/platform/screen.js';
import {
  drawTarget, drawExplosion, drawRocket, drawOre, drawShip, drawDebris,
} from '../../js/platform/render.js';
import { Laser } from '../../js/game/laser.js';
import { Explosion } from '../../js/game/explosion.js';
import { Rocket } from '../../js/game/rocket.js';
import { Ore } from '../../js/game/ore.js';
import { Ship } from '../../js/game/ship.js';
import { Debris } from '../../js/game/debris.js';
import { SAFE_UPDATES } from '../../js/game/constants.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'platform/screen.asm',
  'platform/line.asm', 'platform/render.asm', 'platform/text.asm', 'platform/font.asm', '../tests/spectrum/held.asm',
];
const FRAME_T_STATES = 70908;
const BITMAP = 0xc000;
const ATTRIBUTES = 0xd800;
const PLAYFIELD_CELLS = 640;

// A record of each kind, with the drawing that goes with it.
function thing(kind, Type, size, fields) {
  const record = new Type(new Uint8Array(size), 0);
  for (const [offset, value] of fields) record.set8(offset, value);
  return { kind, Type, bytes: record.bytes };
}
// `size` is the blast size of the ship's rocket, which sets the radius of the target's ring.
const target = (x, y, on = true, size = 1) => ({ ...thing('target', Laser, s.LASER_SIZE, [
  [s.LASER_FLAGS, on ? 3 : 2], [s.LASER_X, x], [s.LASER_Y, y]]), size });
const cross = (x, y) => thing('target_cross', Laser, s.LASER_SIZE, [
  [s.LASER_FLAGS, 3], [s.LASER_X, x], [s.LASER_Y, y]]);
const craft = (x, y, angle, safe) => thing('ship', Ship, s.SHIP_SIZE, [
  [s.SHIP_FLAGS, 1], [s.SHIP_X + 1, x], [s.SHIP_Y + 1, y], [s.SHIP_ANGLE, angle], [s.SHIP_SAFE, safe]]);
const debris = (x, y, age) => thing('debris', Debris, s.DEBRIS_SIZE, [
  [s.DEBRIS_FLAGS, 1], [s.DEBRIS_X, x], [s.DEBRIS_Y, y], [s.DEBRIS_AGE, age]]);
const explosion = (x, y, age) => thing('explosion', Explosion, s.EXPLOSION_SIZE, [
  [s.EXPLOSION_X, x], [s.EXPLOSION_Y, y], [s.EXPLOSION_AGE, age]]);
const rocket = (x, y) => thing('rocket', Rocket, s.ROCKET_SIZE, [
  [s.ROCKET_X, x], [s.ROCKET_Y, y]]);
const ore = (x, y, type) => thing('ore', Ore, s.ORE_SIZE, [
  [s.ORE_X + 1, x], [s.ORE_Y + 1, y], [s.ORE_TYPE, type]]);

const DRAW = {
  ship: drawShip, debris: drawDebris, target: (screen, laser, size) => drawTarget(screen, laser, true, size), target_cross: (screen, laser) => drawTarget(screen, laser, false), explosion: drawExplosion, rocket: drawRocket, ore: drawOre,
};
const draw = (screen, things) => things.forEach(
  ({ kind, Type, bytes, size }) => DRAW[kind](screen, new Type(bytes, 0), size),
);

let labels = 0; // each call needs its own
const call = (things) => things.map(({ kind, bytes, size = 1 }) => {
  const n = labels++;
  return `
        LOCAL over${n}, data${n}
        jp over${n}
data${n}: DEFB ${Array.from(bytes).join(', ')}
over${n}:
        ld ix, data${n}
        ld a, ${size}
        call render_${kind}`;
}).join('');

function compareBitmap(bytes, bitmap, name) {
  const wrong = [];
  for (let offset = 0; offset < bytes.length; offset++) {
    const { x, y } = screenPosition(offset);
    const want = bitmap[(y << 5) | (x >> 3)];
    if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
  }
  assert.deepEqual(wrong.slice(0, 8), [], `${name}: ${wrong.length} bytes differ`);
}

const compareColours = (bytes, buffer, name) => assert.deepEqual(
  [...bytes], [...buffer.attributes.slice(0, PLAYFIELD_CELLS)], name,
);

// Each scene is drawn on a clean screen, twice, to read back the pixels and the colours.
async function compare(scenes) {
  const results = await runZ80(scenes.flatMap(([, things]) => [
    { code: `        call screen_init${call(things)}`, result: [BITMAP, 6140] },
    { code: `        call screen_init${call(things)}`, result: [ATTRIBUTES, PLAYFIELD_CELLS] },
  ]), { includes });
  scenes.forEach(([name, things], i) => {
    const expected = new Screen();
    draw(expected, things);
    compareBitmap(results[i * 2], expected.drawing.bitmap, name);
    compareColours(results[i * 2 + 1], expected.drawing, `${name}: colours`);
  });
}

const EDGES = [[0, 0], [255, 159], [128, 0], [128, 159], [0, 80], [255, 80], [250, 4], [4, 154]];

test('the target and rings match JavaScript, over the edges too', { skip }, async () => {
  await compare([
    ['targets', [target(60, 50), target(130, 90), target(203, 33), target(90, 120, false)]],
    ['targets at the edges', [target(0, 0), target(255, 159), target(128, 157)]],
    ['crosses only', [cross(60, 50), cross(0, 0), cross(255, 159), cross(128, 157)]],
    // Every place in a cell, both ways, and each side of where the bitmap gives way to dots.
    ['crosses in every column of a cell', [0, 1, 2, 3, 4, 5, 6, 7].map((k) => cross(20 + k * 25, 20 + k * 17))],
    ['crosses across the thirds', [58, 61, 63, 64, 66, 125, 128, 131].map((y, k) => cross(12 + k * 31, y))],
    ['crosses just inside and outside', [[3, 3], [250, 156], [251, 70], [2, 40], [100, 2], [140, 157]]
      .map(([x, y]) => cross(x, y))],
    ['target rings of every size', [0, 1, 2, 3].map((size) => target(40 + size * 60, 60, true, size))],
    ['target rings of every size at the edges', EDGES.slice(0, 4).map(([x, y], i) => target(x, y, true, i))],
    ['rings', [0, 1, 2, 3].map((age) => explosion(30 + age * 50, 50, age))],
    ['the larger rings', [4, 5].map((age) => explosion(40 + age * 60, 60, age))],
    ['rings at the edges', EDGES.map(([x, y], i) => explosion(x, y, i & 3))],
  ]);
});

test('the ship flashes red after a crash, and the debris flies, as in JavaScript', { skip }, async () => {
  // Every flash phase, and positions in every phase of the 8x8 cells, across the edges.
  const phases = [];
  for (let safe = 0; safe <= SAFE_UPDATES; safe++) phases.push(craft(100 + safe, 70 + (safe % 5) * 9, safe & 31, safe));
  await compare([
    ['flash phases', phases.slice(0, 13)],
    ['more flash phases', phases.slice(13)],
    ['flashing at the edges', EDGES.map(([x, y], i) => craft(x, y, i * 4, SAFE_UPDATES - (i % 2)))],
    ['flashing at every cell phase', [0, 1, 2, 3, 4, 5, 6, 7].map((k) => craft(40 + k, 33 + k, k, SAFE_UPDATES))],
    ['debris ages', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((age) => debris(20 + age * 22, 50, age))],
    ['debris at the edges', EDGES.map(([x, y], i) => debris(x, y, i))],
    ['no debris', [thing('debris', Debris, s.DEBRIS_SIZE, [[s.DEBRIS_X, 50], [s.DEBRIS_Y, 50]])]],
  ]);
});

test('rockets and ore match JavaScript, over the edges too', { skip }, async () => {
  await compare([
    ['rockets', [...EDGES, [255, 0], [0, 159], [77, 77]].map(([x, y]) => rocket(x, y))],
    ['ore', [0, 1, 2, 3].map((type) => ore(20 + type * 40, 60, type))],
    ['ore at the edges', EDGES.map(([x, y], i) => ore(x, y, i & 3))],
    // Every shift of each type, rows that cross character rows and thirds of the screen.
    ...[0, 1, 2, 3].map((type) => [`ore ${type} at every shift`,
      [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ore(18 + k * 25, 6 + k, type))]),
    ['ore across the thirds', [60, 61, 62, 63, 64, 65, 66, 127].map((y, k) => ore(11 + k * 29, y, k & 3))],
    ['ore just inside and outside', [[2, 2], [249, 157], [250, 80], [1, 40], [100, 1], [140, 158]]
      .map(([x, y], i) => ore(x, y, i & 3))],
  ]);
});

// Two frames of moving things on two screens, then a third which erases the first.
test('nothing is left behind on either screen', { skip }, async () => {
  const frames = [
    [target(10, 2), explosion(250, 158, 3), rocket(255, 159), ore(100, 1, 2)],
    [target(14, 5), explosion(60, 60, 1), rocket(30, 40), ore(101, 3, 2)],
    [rocket(33, 44)],
  ];
  const z80 = `        call screen_init${call(frames[0])}
        call screen_swap${call(frames[1])}
        call screen_swap
        call screen_erase${call(frames[2])}
        call screen_swap
        call screen_erase`;
  // Screen 7 (0xC000) was drawn first, and so now holds the third frame. Screen 5 is empty.
  const results = await runZ80([
    { code: z80, result: [BITMAP, 6140] },
    { code: z80, result: [ATTRIBUTES, PLAYFIELD_CELLS] },
    { code: z80, result: [0x4000, 6140] },
    { code: z80, result: [0x5800, PLAYFIELD_CELLS] },
  ], { includes });
  const expected = new Screen();
  draw(expected, frames[2]);
  compareBitmap(results[0], expected.drawing.bitmap, 'the third frame');
  compareColours(results[1], expected.drawing, 'its colours');
  assert.ok(results[2].every((byte) => byte === 0), 'pixels left on screen 5');
  assert.ok(results[3].every((byte) => byte === WHITE), 'colour left on screen 5');
});

test('full dot and colour lists behave as in JavaScript', { skip }, async () => {
  const dots = Array.from({ length: MAX_DOTS + 3 }, (_, i) => [(i * 37) & 255, (i * 11) % 160]);
  const cells = Array.from({ length: MAX_TINTS + 4 }, (_, i) => [(i % 26) * 8, i & ~1]);
  // Loops over a table of points, as hundreds of separate calls would not fit.
  const each = (points, body) => `
        LOCAL next, over, data
        jp over
data:   DEFB ${points.map(([x, y]) => `${x}, ${y}`).join(', ')}
over:
        ld ix, data
        ld b, ${points.length}
next:
        push bc
        ld e, (ix + 0)
        ld d, (ix + 1)
${body}
        inc ix
        inc ix
        pop bc
        djnz next`;
  const plot = each(dots, '        call screen_plot_dot');
  const tint = each(cells, `        ld a, ${RED}\n        call screen_tint_cell`);
  const fill = `
        ld hl, 0xC000
        ld de, 0xC001
        ld bc, 0x17FF
        ld (hl), 0xFF
        ldir`;
  const [painted, counts, erased] = await runZ80([
    { code: `        call screen_init${tint}`, result: [ATTRIBUTES, PLAYFIELD_CELLS] },
    {
      code: `        call screen_init${plot}
        ld a, (dot_list_C0)
        ld (H_SCRATCH), a
        ld a, (box_list_C0 + 1)         ; the overflow flag
        ld (H_SCRATCH + 1), a`,
      result: ['H_SCRATCH', 2],
    },
    { code: `        call screen_init${fill}${plot}\n        call screen_erase`, result: [BITMAP, 6140] },
  ], { includes });
  const expected = new Screen();
  for (const [x, y] of cells) expected.tintCell(x, y, RED);
  compareColours(painted, expected.drawing, 'colours');
  assert.deepEqual([...counts], [MAX_DOTS, 1]);
  // The whole playfield is cleared, and the panel below it is not.
  const cleared = new Screen();
  cleared.drawing.bitmap.fill(0xff);
  for (const [x, y] of dots) cleared.plotDot(x, y);
  cleared.erase();
  compareBitmap(erased, cleared.drawing.bitmap, 'erased');
});

// Timed with the frame counter: 16 dots, 256 times, drawn alone and then drawn and erased.
test('T-states per dot', { skip }, async (t) => {
  const run = (things, after) => ({
    code: `        LOCAL again, over, data
        jp over
data:   DEFB ${Array.from(things.bytes).join(', ')}
over:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, 0
again:  push bc
        ld ix, data
        call render_${things.kind}
${after}
        pop bc
        djnz again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  });
  const forget = `        xor a
        ld (dot_list_C0), a
        ld (tint_list_C0), a`;
  const ring = explosion(128, 80, 3);
  const results = await runZ80([
    run(ring, forget), run(ring, '        call screen_erase'),
    run(target(128, 80), '        call screen_erase'),
  ], { includes });
  const [drawn, both, aimed] = results.map(([frames]) => (frames * FRAME_T_STATES) / 256);
  t.diagnostic(`a dot: about ${(drawn / 16).toFixed(0)} to draw, `
    + `${((both - drawn) / 16).toFixed(0)} to erase`);
  t.diagnostic(`an explosion ring: about ${both.toFixed(0)}; the target: ${aimed.toFixed(0)}`);
  assert.ok(drawn > 0 && both < 16 * 800, `${both}`);
});
