import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Screen, MAX_BOXES } from '../js/platform/screen.js';
import { drawShape } from '../js/platform/line.js';

const square = new Int8Array([-16, -16, 16, -16, 16, 16, -16, 16, -16, -16]);
const blank = (buffer) => buffer.bitmap.every((value) => value === 0);

// One update as the game does it: erase, draw, record, show.
function update(screen, x, y) {
  screen.erase();
  drawShape(screen, x, y, square, 0, 5);
  screen.addBox(x, y, 16);
  screen.swap();
}

test('a moving object leaves no trail in either buffer', () => {
  const screen = new Screen();
  for (let step = 0; step < 300; step++) {
    const x = (step * 3) & 0xff;
    const y = (step * 5) % 160;
    update(screen, x, y);
    const expected = new Screen();
    drawShape(expected, x, y, square, 0, 5);
    assert.deepEqual(screen.shown.bitmap, expected.drawing.bitmap, `step ${step}`);
  }
});

test('wrapped boxes are fully erased', () => {
  for (const [x, y] of [[0, 80], [255, 80], [100, 0], [100, 159], [0, 0], [-10, -10], [260, 170]]) {
    const screen = new Screen();
    drawShape(screen, x, y, square, 0, 5);
    screen.addBox(x, y, 16);
    screen.erase();
    assert.ok(blank(screen.drawing), `${x},${y}`);
  }
});

test('a box is widened to whole bytes and no further', () => {
  const screen = new Screen();
  screen.drawing.bitmap.fill(0xff);
  screen.addBox(12, 10, 2); // pixels 10-14 across, 8-12 down
  screen.erase();
  const cleared = [...screen.drawing.bitmap.entries()].filter(([, v]) => v === 0).map(([i]) => i);
  assert.deepEqual(cleared, [8, 9, 10, 11, 12].map((row) => row * 32 + 1));
});

test('erasing never touches the panel', () => {
  const screen = new Screen();
  screen.drawing.bitmap.fill(0xff);
  screen.addBox(50, 159, 79);
  screen.erase();
  assert.ok(screen.drawing.bitmap.slice(160 * 32).every((value) => value === 0xff));
});

test('each buffer keeps its own list', () => {
  const screen = new Screen();
  screen.addBox(10, 10, 1);
  screen.swap();
  assert.equal(screen.drawing.boxCount, 0);
  screen.swap();
  assert.equal(screen.drawing.boxCount, 1);
});

test('a full list holds every box', () => {
  const screen = new Screen();
  for (let i = 0; i < MAX_BOXES; i++) {
    screen.plot(i * 5, i * 3);
    screen.addBox(i * 5, i * 3, 0);
  }
  assert.equal(screen.drawing.overflowed, false);
  screen.erase();
  assert.ok(blank(screen.drawing));
});

test('one box too many clears the whole playfield', () => {
  const screen = new Screen();
  for (let i = 0; i <= MAX_BOXES; i++) screen.addBox(0, 0, 0);
  screen.plot(200, 100);
  screen.erase();
  assert.ok(blank(screen.drawing));
  assert.equal(screen.drawing.overflowed, false);
});
