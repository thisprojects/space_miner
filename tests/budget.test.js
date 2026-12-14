import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Screen } from '../js/platform/screen.js';
import { drawLine, drawShape } from '../js/platform/line.js';
import { LINE_PIXEL_LIMIT } from '../js/game/constants.js';

const hexagon = new Int8Array([16, 0, 8, 14, -8, 14, -16, 0, -8, -14, 8, -14, 16, 0]);

test('known shapes give known counts', () => {
  const screen = new Screen();
  drawLine(screen, 0, 0, 0, 0);
  assert.equal(screen.linePixels, 1);
  drawLine(screen, 250, 5, 260, 9); // wraps: still 11 pixels
  assert.equal(screen.linePixels, 12);
  screen.resetCounts();
  drawShape(screen, 100, 80, hexagon, 0, 7);
  assert.equal(screen.linePixels, 94);
});

test('points are not line pixels', () => {
  const screen = new Screen();
  screen.plot(1, 1);
  assert.equal(screen.linePixels, 0);
});

test('bytes cleared are counted', () => {
  const screen = new Screen();
  screen.addBox(16, 20, 2); // 2 bytes wide (pixels 14-18), 5 rows
  screen.addBox(100, 100, 0);
  screen.erase();
  assert.equal(screen.bytesCleared, 11);
  screen.resetCounts();
  screen.erase();
  assert.equal(screen.bytesCleared, 0);
});

test('a full clear counts the whole playfield', () => {
  const screen = new Screen();
  for (let i = 0; i < 49; i++) screen.addBox(0, 0, 0);
  screen.erase();
  assert.equal(screen.bytesCleared, 5120);
});

test('over budget starts above the limit', () => {
  const screen = new Screen();
  assert.equal(LINE_PIXEL_LIMIT, 500);
  for (let i = 0; i < 5; i++) drawLine(screen, 0, i, 99, i);
  assert.equal(screen.linePixels, 500);
  assert.equal(screen.overBudget(), false);
  drawLine(screen, 0, 10, 0, 10);
  assert.equal(screen.overBudget(), true);
});
