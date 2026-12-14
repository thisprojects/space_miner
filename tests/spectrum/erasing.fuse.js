// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen, MAX_BOXES } from '../../js/platform/screen.js';

const skip = fuseMissing;
const includes = ['game/constants.asm', 'platform/screen.asm'];
const FRAME_T_STATES = 70908;

const addBox = ([x, y, radius]) => `
        ld de, ${(y << 8) | x}
        ld a, ${radius}
        call screen_add_box`;
const erase = '\n        call screen_erase';
const fill = `
        ld hl, 0xC000                   ; set every pixel of the drawing screen
        ld de, 0xC001
        ld bc, 0x17FF
        ld (hl), 0xFF
        ldir`;

// Fills a screen, erases the boxes on it and compares with JavaScript doing the same.
async function compare(screens) {
  const results = await runZ80(screens.map((boxes) => ({
    code: `        call screen_init${fill}${boxes.map(addBox).join('')}${erase}`,
    result: [0xc000, 6140],
  })), { includes });
  results.forEach((bytes, index) => {
    const expected = new Screen();
    expected.drawing.bitmap.fill(0xff);
    for (const box of screens[index]) expected.addBox(...box);
    expected.erase();
    const wrong = [];
    for (let offset = 0; offset < bytes.length; offset++) {
      const { x, y } = screenPosition(offset);
      const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
      if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
    }
    assert.deepEqual(wrong.slice(0, 8), [], `screen ${index}: ${wrong.length} bytes differ`);
  });
}

test('boxes of every width match JavaScript', { skip }, async () => {
  await compare([
    [[20, 20, 0], [51, 20, 1], [90, 20, 3], [130, 20, 8], [180, 20, 16], [120, 100, 40]],
    [[13, 90, 5], [47, 90, 12], [125, 80, 79]],
    [[7, 7, 2], [200, 50, 20], [60, 120, 30], [160, 130, 25]],
  ]);
});

test('wrapped boxes match JavaScript', { skip }, async () => {
  await compare([
    [[0, 40, 16], [255, 90, 16], [100, 0, 16], [180, 159, 16]],
    [[0, 0, 20]],
    [[255, 159, 33]],
    [[3, 150, 79]],
  ]);
});

test('a full list, and one box too many', { skip }, async () => {
  const many = (count) => Array.from({ length: count }, (_, i) => [(i % 12) * 21 + 4,
    ((i / 12) | 0) * 30 + 8, i % 4]);
  await compare([many(MAX_BOXES), many(MAX_BOXES + 1)]);
});

test('each screen keeps its own list', { skip }, async () => {
  const [first, second] = await runZ80([
    {
      // A box noted for screen 7 is not cleared from screen 5.
      code: `        call screen_init${addBox([4, 0, 3])}
        call screen_swap
        ld a, 0xFF
        ld (0x4000), a${erase}`,
      result: [0x4000, 1],
    },
    {
      // It is cleared when screen 7 is drawn into again.
      code: `        call screen_init${addBox([4, 0, 3])}
        call screen_swap${erase}
        call screen_swap
        ld a, 0xFF
        ld (0xC000), a${erase}`,
      result: [0xc000, 1],
    },
  ], { includes });
  assert.deepEqual([...first], [0xff]);
  assert.deepEqual([...second], [0]);
});

// Timed with the frame counter, in Fuse, which models contention.
test('T-states per box', { skip }, async (t) => {
  // radius, repeats
  const timed = [[0, 512], [2, 512], [8, 512], [16, 512], [40, 128]];
  const measure = (body, repeats) => ({
    code: `        LOCAL again
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld bc, ${repeats}
again:  push bc${body}
        pop bc
        dec bc
        ld a, b
        or c
        jr nz, again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  });
  const results = await runZ80([
    ...timed.map(([radius, repeats]) => measure(`${addBox([100, 60, radius])}${erase}`, repeats)),
    // 49 boxes force a clear of the whole playfield.
    measure(`
        ld a, 1
        ld (box_list_C0 + 1), a${erase}`, 64),
  ], { includes });

  const names = [...timed.map(([radius]) => `radius ${radius}`), 'whole playfield'];
  const repeats = [...timed.map(([, count]) => count), 64];
  results.forEach(([frames], i) => {
    const each = Math.round((frames * FRAME_T_STATES) / repeats[i] / 100) * 100;
    t.diagnostic(`${names[i]}: ${frames} frames, about ${each} T-states`);
    assert.ok(frames > 0);
  });
});
