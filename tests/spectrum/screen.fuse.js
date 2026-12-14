// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen } from '../../js/platform/screen.js';

const skip = fuseMissing;
const includes = ['game/constants.asm', 'platform/screen.asm'];
const DRAWING = 0xc000; // screen 7, where drawing starts
const peek = (address, length) => ({ code: '', result: [address, length] });

// Both edges, every bit, every third of the screen, and rows that must be ignored.
const POINTS = [
  ...Array.from({ length: 160 }, (_, y) => [(y * 37) & 0xff, y]),
  ...Array.from({ length: 8 }, (_, x) => [x, 1]),
  [0, 0], [255, 0], [0, 159], [255, 159], [10, 160], [10, 191], [10, 255],
];

test('points match the JavaScript framebuffer', { skip }, async () => {
  const plots = POINTS.map(([x, y]) => `
        ld de, ${(y << 8) | x}
        call screen_plot`).join('');
  // Everything but the last four bytes of the screen, so that it fits in one launch.
  const [bytes] = await runZ80(
    [{ code: `        call screen_init${plots}`, result: [DRAWING, 6140] }], { includes },
  );

  const expected = new Screen();
  for (const [x, y] of POINTS) expected.plot(x, y);
  const wrong = [];
  for (let offset = 0; offset < bytes.length; offset++) {
    const { x, y } = screenPosition(offset);
    const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
    if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
  }
  assert.deepEqual(wrong, []);
});

test('row table, panel colours and screen clearing', { skip }, async () => {
  const colour = (column, row, value) => `
        ld bc, ${(row << 8) | column}
        ld a, ${value}
        call screen_panel_colour`;
  const code = `
        ld hl, 0x4000                   ; dirty both screens first
        ld (hl), 0xFF
        ld (0x5AFF), a
        call screen_init${colour(0, 0, 16)}${colour(31, 3, 48)}${colour(32, 0, 9)}${colour(0, 4, 9)}`;
  const [rows, attributes, other] = await runZ80([
    { code, result: ['screen_rows', 320] },
    peek(DRAWING + 0x1800, 768),
    peek(0x5800, 768),
  ], { includes });

  for (let y = 0; y < 160; y++) {
    const offset = rows[y * 2] | (rows[y * 2 + 1] << 8);
    assert.deepEqual(screenPosition(offset), { x: 0, y }, `row ${y}`);
  }
  const expected = new Uint8Array(768).fill(7);
  expected[640] = 16;
  expected[767] = 48;
  assert.deepEqual(attributes, expected);
  assert.ok(other.every((value) => value === 7), 'screen 5 keeps its own colours');
});

test('swapping takes two frames, and a late update one more', { skip }, async () => {
  const swaps = '        call screen_swap\n'.repeat(10);
  const note = (at) => `
        ld a, (screen_ticks)
        ld (H_SCRATCH + ${at}), a
        ld a, (screen_base)
        ld (H_SCRATCH + ${at + 1}), a
        ld a, (screen_port)
        ld (H_SCRATCH + ${at + 2}), a`;
  const code = `
        call screen_init
        call screen_swap${note(0)}
${swaps}${note(3)}
        halt                            ; three frames of work
        halt
        halt
        call screen_swap${note(6)}`;
  const [notes] = await runZ80([{ code, result: ['H_SCRATCH', 9] }], { includes });
  const [start, base1, port1, onTime, base2, port2, late, base3, port3] = notes;

  assert.equal((onTime - start) & 0xff, 20);
  assert.equal((late - onTime) & 0xff, 4);
  assert.deepEqual([base1, port1], [0x40, 0x1f]); // screen 7 shown, drawing into 5
  assert.deepEqual([base2, port2], [0x40, 0x1f]); // ten swaps later, the same
  assert.deepEqual([base3, port3], [0xc0, 0x17]);
});
