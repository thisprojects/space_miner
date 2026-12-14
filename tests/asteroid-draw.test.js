import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';
import { ASTEROID_SHAPE } from '../js/game/tables.js';
import { Screen } from '../js/platform/screen.js';
import { drawLine } from '../js/platform/line.js';
import { drawAsteroid } from '../js/platform/render.js';

function asteroid(mask, { x = 100, y = 80, angle = 0, outlines = 0xe4 } = {}) {
  const made = spawnAsteroid(createAsteroids(), new Random(), x, y);
  made.set8(s.AST_MASK, mask);
  made.set8(s.AST_ANGLE, angle);
  made.set8(s.AST_OUTLINES, outlines); // 0xe4: outline n at position n
  return made;
}

const draw = (made) => {
  const screen = new Screen();
  drawAsteroid(screen, made);
  return screen;
};

// The lines an asteroid should be made of, written out the long way.
function expected({ mask, x, y, angle, outlines }) {
  const screen = new Screen();
  for (let position = 0; position < 4; position++) {
    if (!(mask & (1 << position))) continue;
    const outline = (outlines >> (position * 2)) & 3;
    const start = (outline * 32 + ((angle + position * 8) & 31)) * 3;
    const point = (i) => [x + ASTEROID_SHAPE[(start + i) * 2], y + ASTEROID_SHAPE[(start + i) * 2 + 1]];
    for (let i = 0; i < 2; i++) drawLine(screen, ...point(i), ...point(i + 1));
    const present = (other) => mask & (1 << (other & 3));
    if (!present(position + 3)) drawLine(screen, x, y, ...point(0));
    if (!present(position + 1)) drawLine(screen, x, y, ...point(2));
  }
  return screen;
}

test('every mask draws its quarters and exposed cut edges, at several angles', () => {
  for (let mask = 1; mask <= 15; mask++) {
    for (const angle of [0, 3, 8, 13, 31]) {
      const options = { x: 100, y: 80, angle, outlines: 0x1b };
      assert.deepEqual(
        draw(asteroid(mask, options)).drawing.bitmap,
        expected({ mask, ...options }).drawing.bitmap,
        `mask ${mask}, angle ${angle}`,
      );
    }
  }
});

test('a whole asteroid has no lines inside it', () => {
  const screen = draw(asteroid(0x0f));
  for (let y = 75; y <= 85; y++) {
    for (let x = 95; x <= 105; x++) {
      assert.equal(screen.drawing.bitmap[y * 32 + (x >> 3)] & (0x80 >> (x & 7)), 0, `${x},${y}`);
    }
  }
});

test('pixels are counted, and cost what the plan says', () => {
  const pixels = (mask) => draw(asteroid(mask)).linePixels;
  assert.ok(pixels(0x0f) > 70 && pixels(0x0f) < 100);
  assert.ok(pixels(0x07) > pixels(0x0f) - 5 && pixels(0x07) < 110);
  assert.ok(pixels(0x01) < 60);
});

test('asteroids wrap across edges and are erased completely', () => {
  for (const [x, y] of [[0, 80], [255, 80], [100, 0], [100, 159], [255, 159]]) {
    for (let angle = 0; angle < 32; angle++) {
      const screen = draw(asteroid(0x0f, { x, y, angle }));
      assert.ok(screen.drawing.bitmap.slice(160 * 32).every((value) => value === 0));
      screen.erase();
      assert.ok(screen.drawing.bitmap.every((value) => value === 0), `${x},${y} angle ${angle}`);
    }
  }
  const split = draw(asteroid(0x0f, { x: 0, y: 80 })).drawing.bitmap;
  const columns = [...split.entries()].filter(([, v]) => v).map(([i]) => i % 32);
  assert.ok(columns.includes(0) && columns.includes(31));
});
