import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../js/platform/screen.js';
import { toRGBA } from '../js/platform/pixels.js';

const lit = (bitmap) => [...bitmap.entries()].filter(([, value]) => value !== 0);

test('sizes match the Spectrum screen', () => {
  const screen = new s.Screen();
  assert.equal(screen.drawing.bitmap.length, 6144);
  assert.equal(screen.drawing.attributes.length, 768);
});

test('points set the right bit', () => {
  const screen = new s.Screen();
  screen.plot(0, 0);
  screen.plot(7, 0);
  screen.plot(8, 1);
  screen.plot(255, 159);
  assert.deepEqual(lit(screen.drawing.bitmap), [[0, 0x81], [33, 0x80], [5119, 0x01]]);
});

test('x wraps and rows outside the playfield are ignored', () => {
  const screen = new s.Screen();
  screen.plot(256, 0);
  screen.plot(-1, 2);
  screen.plot(0, -1);
  screen.plot(0, 160);
  screen.plot(0, 191);
  assert.deepEqual(lit(screen.drawing.bitmap), [[0, 0x80], [95, 0x01]]);
});

test('drawing is not shown until the buffers swap', () => {
  const screen = new s.Screen();
  screen.plot(0, 0);
  assert.equal(screen.shown.bitmap[0], 0);
  screen.swap();
  assert.equal(screen.shown.bitmap[0], 0x80);
  assert.equal(screen.drawing.bitmap[0], 0);
  screen.swap();
  assert.equal(screen.drawing.bitmap[0], 0x80);
});

test('only the panel can be coloured', () => {
  const screen = new s.Screen();
  const red = s.attribute(s.RED);
  screen.setPanelColour(0, 0, red);
  screen.setPanelColour(31, 3, red);
  for (const [column, row] of [[0, -1], [0, 4], [-1, 0], [32, 0]]) {
    screen.setPanelColour(column, row, red);
  }
  const changed = [...screen.drawing.attributes.entries()]
    .filter(([, value]) => value !== s.attribute(s.WHITE))
    .map(([index]) => index);
  assert.deepEqual(changed, [640, 767]);
});

test('pixels take ink or paper colour', () => {
  const screen = new s.Screen();
  screen.plot(0, 0);
  screen.setPanelColour(0, 0, s.attribute(s.YELLOW, s.BLUE) | s.BRIGHT);
  const rgba = new Uint8ClampedArray(256 * 192 * 4);
  toRGBA(screen.drawing, rgba);
  const at = (x, y) => [...rgba.slice((y * 256 + x) * 4, (y * 256 + x) * 4 + 4)];
  assert.deepEqual(at(0, 0), [215, 215, 215, 255]);
  assert.deepEqual(at(1, 0), [0, 0, 0, 255]);
  assert.deepEqual(at(0, 160), [0, 0, 255, 255]);
});
