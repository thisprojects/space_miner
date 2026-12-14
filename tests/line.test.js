import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawLine, drawShape } from '../js/platform/line.js';
import { Screen } from '../js/platform/screen.js';

// The lit pixels of the drawing buffer, as sorted "x,y" strings.
function pixels(draw) {
  const screen = new Screen();
  draw(screen);
  const lit = [];
  for (let y = 0; y < 192; y++) {
    for (let x = 0; x < 256; x++) {
      if (screen.drawing.bitmap[y * 32 + (x >> 3)] & (0x80 >> (x & 7))) lit.push(`${x},${y}`);
    }
  }
  return lit.sort();
}
const line = (x0, y0, x1, y1) => pixels((screen) => drawLine(screen, x0, y0, x1, y1));
const points = (list) => list.map(([x, y]) => `${x},${y}`).sort();

// (0,0) to (5,2), worked out by hand.
const SHALLOW = [[0, 0], [1, 0], [2, 1], [3, 1], [4, 2], [5, 2]];

test('exact pixels in all eight octants', () => {
  for (const [sx, sy, steep] of [
    [1, 1, false], [-1, 1, false], [1, -1, false], [-1, -1, false],
    [1, 1, true], [-1, 1, true], [1, -1, true], [-1, -1, true],
  ]) {
    const map = ([x, y]) => {
      const [a, b] = steep ? [y, x] : [x, y];
      return [100 + sx * a, 80 + sy * b];
    };
    const [x1, y1] = map([5, 2]);
    assert.deepEqual(line(100, 80, x1, y1), points(SHALLOW.map(map)), `${sx} ${sy} ${steep}`);
  }
});

test('a line of no length is one point', () => {
  assert.deepEqual(line(10, 10, 10, 10), ['10,10']);
});

test('every direction has both ends and one pixel per step', () => {
  for (let dx = -20; dx <= 20; dx++) {
    for (let dy = -20; dy <= 20; dy++) {
      const lit = line(100, 80, 100 + dx, 80 + dy);
      assert.ok(lit.includes('100,80') && lit.includes(`${100 + dx},${80 + dy}`));
      assert.equal(lit.length, Math.max(Math.abs(dx), Math.abs(dy)) + 1);
    }
  }
});

test('the longest lines are drawn in full', () => {
  assert.equal(line(0, 0, 127, 127).length, 128);
});

test('lines wrap at all four edges', () => {
  assert.deepEqual(line(254, 5, 257, 5), points([[254, 5], [255, 5], [0, 5], [1, 5]]));
  assert.deepEqual(line(1, 5, -2, 5), points([[1, 5], [0, 5], [255, 5], [254, 5]]));
  assert.deepEqual(line(5, 158, 5, 161), points([[5, 158], [5, 159], [5, 0], [5, 1]]));
  assert.deepEqual(line(5, 1, 5, -2), points([[5, 1], [5, 0], [5, 159], [5, 158]]));
});

test('nothing is drawn in the panel', () => {
  const lit = pixels((screen) => {
    for (let x = 0; x < 256; x += 8) drawLine(screen, x, 120, x + 30, 220);
  });
  assert.ok(lit.length > 0);
  assert.ok(lit.every((point) => Number(point.split(',')[1]) < 160));
});

test('a shape joins its vertices around the centre', () => {
  const vertices = new Int8Array([9, 9, -2, -2, 2, -2, 2, 2, -2, 2, -2, -2]);
  const square = pixels((screen) => drawShape(screen, 0, 0, vertices, 1, 5));
  assert.equal(square.length, 16);
  for (const corner of ['254,158', '2,158', '2,2', '254,2']) assert.ok(square.includes(corner));
});
