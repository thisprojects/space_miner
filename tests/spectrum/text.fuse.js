// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen } from '../../js/platform/screen.js';
import { drawChar, drawText, drawNumber } from '../../js/platform/text.js';
import { FONT_FIRST, FONT_LAST } from '../../js/platform/font.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'platform/screen.asm', 'platform/font.asm', 'platform/text.asm',
];

// The whole bitmap but its last 4 bytes, which do not fit in a result.
function compareBitmap(bytes, screen, name) {
  const wrong = [];
  for (let offset = 0; offset < bytes.length; offset++) {
    const { x, y } = screenPosition(offset);
    const want = screen.drawing.bitmap[(y << 5) | (x >> 3)];
    if (bytes[offset] !== want) wrong.push({ column: x >> 3, line: y, got: bytes[offset], want });
  }
  assert.deepEqual(wrong.slice(0, 8), [], `${name}: ${wrong.length} bytes differ`);
}

const at = (column, row) => `
        ld bc, ${(row << 8) | column}`;

// Loops over a table of [column, row, code], as hundreds of separate calls would not fit.
const characters = (list) => `
        LOCAL next, over, data
        jp over
data:   DEFB ${list.map((each) => each.join(', ')).join(', ')}
over:
        ld hl, data
        ld a, ${list.length}
next:
        push af
        ld c, (hl)
        inc hl
        ld b, (hl)
        inc hl
        ld a, (hl)
        inc hl
        call text_char
        pop af
        dec a
        jr nz, next`;

test('every character matches JavaScript in all three thirds', { skip }, async () => {
  const codes = Array.from({ length: FONT_LAST - FONT_FIRST + 1 }, (_, i) => FONT_FIRST + i);
  codes.push(0, 31, FONT_LAST + 1, 127, 255); // not in the font
  // Each third takes the whole set, from its first cell, and its last row ends at column 31.
  const lists = [0, 8, 16].map((top) => [
    ...codes.map((code, i) => [i % 32, top + (i >> 5), code]),
    ...codes.slice(16, 48).map((code, i) => [i, top + 7, code]),
  ]);
  const offScreen = [[32, 0, 65], [255, 1, 65], [0, 24, 65], [3, 255, 65], [31, 23, 66]];
  const screens = [...lists, offScreen];
  const results = await runZ80(screens.map((list) => ({
    code: `        call screen_init${characters(list)}`,
    result: [0xc000, 6140],
  })), { includes });
  results.forEach((bytes, i) => {
    const expected = new Screen();
    for (const [column, row, code] of screens[i]) drawChar(expected, column, row, code);
    compareBitmap(bytes, expected, `screen ${i}`);
  });
});

test('strings and numbers of 1 to 6 digits match JavaScript', { skip }, async () => {
  const strings = [[1, 0, 'CREDITS'], [23, 9, 'LEVEL'], [28, 17, 'OFF THE EDGE'], [0, 5, '']];
  const numbers = [];
  for (let places = 1; places <= 6; places++) {
    numbers.push([0, places, 0x123456, places], [10, places + 8, 0x907018, places],
      [20, places + 16, 0x000009, places]);
  }
  numbers.push([29, 0, 0x654321, 6]); // runs off the right
  const code = `        call screen_init
        LOCAL over${strings.map((_, i) => `, s${i}`).join('')}${numbers.map((_, i) => `, n${i}`).join('')}
        jp over
${strings.map(([, , text], i) => `s${i}: DEFB ${[...text].map((c) => c.charCodeAt(0)).concat(0).join(', ')}`).join('\n')}
${numbers.map(([, , value], i) => `n${i}: DEFB ${value & 0xff}, ${(value >> 8) & 0xff}, ${value >> 16}`).join('\n')}
over:${strings.map(([column, row], i) => `${at(column, row)}
        ld hl, s${i}
        call text_draw`).join('')}${numbers.map(([column, row, , places], i) => `${at(column, row)}
        ld hl, n${i}
        ld a, ${places}
        call text_number`).join('')}`;
  const [bytes] = await runZ80([{ code, result: [0xc000, 6140] }], { includes });
  const expected = new Screen();
  for (const [column, row, text] of strings) drawText(expected, column, row, text);
  for (const [column, row, value, places] of numbers) {
    drawNumber(expected, column, row, value, places);
  }
  compareBitmap(bytes, expected, 'strings and numbers');
});

test('text goes to whichever screen is being drawn, over what was there', { skip }, async () => {
  const code = `        call screen_init
        call screen_swap                ; now drawing screen 5
        ld hl, 0x4000
        ld (hl), 0xFF                   ; in the first cell, to be replaced
        ld bc, 0
        ld a, 65
        call text_char
        ld bc, ${(12 << 8) | 7}
        ld a, 66
        call text_char`;
  const [bytes] = await runZ80([{ code, result: [0x4000, 6140] }], { includes });
  const expected = new Screen();
  drawChar(expected, 0, 0, 65);
  drawChar(expected, 7, 12, 66);
  compareBitmap(bytes, expected, 'screen 5');
});
