// The ready-shifted bitmaps the Spectrum draws are the same dots the prototype plots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROSS_SPRITE, ORE_SPRITE, ORE_SHAPE, ORE_DOTS, ORE_TYPES } from '../js/game/tables.js';
import { ORE_RADIUS } from '../js/game/constants.js';

// The lit points of one shifted bitmap, as "dx,dy" from the centre.
function points(table, at, shift, reach) {
  const found = [];
  for (let row = 0; row <= 2 * reach; row++) {
    const word = (table[at + row * 2] << 8) | table[at + row * 2 + 1];
    for (let bit = 0; bit < 16; bit++) {
      if (word & (0x8000 >> bit)) found.push(`${bit - shift - reach},${row - reach}`);
    }
  }
  return found.sort();
}

test('each ore bitmap holds the dots of its shape, at every shift', () => {
  const size = (2 * ORE_RADIUS + 1) * 2;
  assert.equal(ORE_SPRITE.length, ORE_TYPES * 8 * size);
  for (let type = 0; type < ORE_TYPES; type++) {
    const dots = Array.from({ length: ORE_DOTS }, (_, i) => (
      `${ORE_SHAPE[(type * ORE_DOTS + i) * 2]},${ORE_SHAPE[(type * ORE_DOTS + i) * 2 + 1]}`)).sort();
    for (let shift = 0; shift < 8; shift++) {
      assert.deepEqual(points(ORE_SPRITE, (type * 8 + shift) * size, shift, ORE_RADIUS), dots,
        `type ${type}, shift ${shift}`);
    }
  }
});

test("the cross's bitmap holds its arms, at every shift", () => {
  const arms = [];
  for (let step = 1; step <= 3; step++) arms.push(`${-step},0`, `${step},0`, `0,${-step}`, `0,${step}`);
  assert.equal(CROSS_SPRITE.length, 8 * 14);
  for (let shift = 0; shift < 8; shift++) {
    assert.deepEqual(points(CROSS_SPRITE, shift * 14, shift, 3), arms.sort(), `shift ${shift}`);
  }
});
