// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen } from '../../js/platform/screen.js';
import { drawLine, drawShape } from '../../js/platform/line.js';

const skip = fuseMissing;
const includes = ['game/constants.asm', 'platform/screen.asm', 'platform/line.asm'];
const FRAME_T_STATES = 70908;

const call = ([x, y, dx, dy]) => `
        ld de, ${(y << 8) | x}
        ld bc, ${((dy & 0xff) << 8) | (dx & 0xff)}
        call line_draw`;

// Draws each list on its own screen, in Z80 and in JavaScript, and compares the two.
async function compare(screens) {
  const results = await runZ80(screens.map(({ z80, data = '' }) => ({
    code: `        call screen_init${z80}
        jp done
${data}
done:`,
    result: [0xc000, 6140],
  })), { includes });
  results.forEach((bytes, index) => {
    const expected = new Screen();
    screens[index].js(expected);
    const wrong = [];
    for (let offset = 0; offset < bytes.length; offset++) {
      const { x, y } = screenPosition(offset);
      const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
      if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
    }
    assert.deepEqual(wrong.slice(0, 8), [], `screen ${index}: ${wrong.length} bytes differ`);
  });
}

const lines = (list) => ({
  z80: list.map(call).join(''),
  js: (screen) => list.forEach(([x, y, dx, dy]) => drawLine(screen, x, y, x + dx, y + dy)),
});

test('every direction matches JavaScript', { skip }, async () => {
  // Lines from the middle of 32x32 cells, so that they do not touch each other.
  const ends = [-15, -11, -6, -1, 0, 1, 4, 9, 15];
  const all = ends.flatMap((dx) => ends.map((dy) => [dx, dy]));
  const screens = [];
  for (let first = 0; first < all.length; first += 40) {
    screens.push(lines(all.slice(first, first + 40).map(
      ([dx, dy], i) => [(i % 8) * 32 + 16, ((i / 8) | 0) * 32 + 16, dx, dy],
    )));
  }
  await compare(screens);
});

test('long lines and wrapping match JavaScript', { skip }, async () => {
  // Steep lines of the greatest length, down and up, crossing every row boundary.
  const steep = Array.from({ length: 32 }, (_, i) => [
    i * 8 + 3, (i * 13) % 160, (i % 3) - 1, i % 2 ? -127 : 127,
  ]);
  // Shallow lines that leave both sides.
  const shallow = Array.from({ length: 32 }, (_, i) => [
    i % 2 ? 20 : 235, i * 5, i % 2 ? -127 : 127, (i % 3) - 1,
  ]);
  const corners = [
    [250, 155, 20, 20], [5, 4, -20, -20], [250, 4, 20, -20], [5, 155, -20, 20],
    [100, 0, 127, -127], [100, 159, -90, 127], [0, 64, -127, 90], [255, 63, 127, -90],
  ];
  await compare([lines(steep), lines(shallow), lines(corners)]);
});

test('shapes match JavaScript', { skip }, async () => {
  const hexagon = [16, 0, 8, 14, -8, 14, -16, 0, -8, -14, 8, -14, 16, 0];
  const centres = [[40, 40], [0, 80], [128, 0], [128, 159], [255, 155], [200, 100]];
  await compare([{
    z80: centres.map(([x, y]) => `
        ld de, ${(y << 8) | x}
        ld hl, hexagon
        ld b, 7
        call line_shape`).join(''),
    data: `hexagon: DEFB ${hexagon.join(', ')}`,
    js: (screen) => centres.forEach(
      ([x, y]) => drawShape(screen, x, y, new Int8Array(hexagon), 0, 7),
    ),
  }]);
});

// Timed with the frame counter, in Fuse, which models contention. Each entry draws one line
// 512 times; the figure is per pixel and includes setting up the line.
test('T-states per pixel', { skip }, async (t) => {
  const timed = [
    ['horizontal', 99, 0], ['shallow down', 99, 40], ['shallow up', -99, -40],
    ['diagonal', 99, 99], ['steep down', 40, 99], ['steep up', -40, -99], ['vertical', 0, 99],
    ['short shallow', 15, 6], ['short steep', 6, 15],
  ];
  const results = await runZ80(timed.map(([, dx, dy]) => ({
    code: `        LOCAL again
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld bc, 512
again:  push bc${call([128, dy < 0 ? 110 : 20, dx, dy])}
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
  })), { includes });

  results.forEach(([frames], i) => {
    const [name, dx, dy] = timed[i];
    const pixels = Math.max(Math.abs(dx), Math.abs(dy)) + 1;
    const each = (frames * FRAME_T_STATES) / (512 * pixels);
    t.diagnostic(`${name}: ${frames} frames, ${each.toFixed(0)} T-states per pixel`);
    assert.ok(frames > 0 && each < 250, `${name}: ${each}`);
  });
});
