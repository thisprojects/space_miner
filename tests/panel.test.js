import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Panel, FIELDS, BAR_CELLS } from '../js/platform/panel.js';
import { Screen } from '../js/platform/screen.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';
import { Stats } from '../js/game/stats.js';
import { Cargo } from '../js/game/ore.js';
import * as s from '../js/game/structs.js';
import { BAR_STEPS } from '../js/game/constants.js';

function setUp() {
  const screen = new Screen();
  const panel = new Panel();
  panel.reset(screen);
  const stats = new Stats();
  stats.reset();
  const cargo = new Cargo();
  const update = () => {
    const count = panel.update(screen, stats, cargo);
    screen.swap();
    return count;
  };
  return { screen, stats, cargo, update };
}

// The text in the shown buffer at a panel cell.
function read(screen, column, row, length) {
  return Array.from({ length }, (_, i) => {
    const cell = String(Array.from({ length: 8 }, (__, line) =>
      screen.shown.bitmap[((20 + row) * 8 + line) * 32 + column + i]));
    for (let code = FONT_FIRST; code <= 90; code++) {
      const at = (code - FONT_FIRST) * 8;
      if (String([...FONT.slice(at, at + 8)]) === cell) return String.fromCharCode(code);
    }
    return '#';
  }).join('');
}
const bar = (buffer, column) => Array.from({ length: BAR_CELLS }, (_, i) =>
  buffer.bitmap[(21 * 8 + 3) * 32 + column + i]);

test('a new game shows its labels and values in both buffers', () => {
  const { screen, update } = setUp();
  for (let i = 0; i < 2; i++) {
    assert.equal(update(), FIELDS.length);
    assert.equal(read(screen, 1, 0, 14), 'CREDITS 000000');
    assert.equal(read(screen, 23, 0, 8), 'LEVEL 01');
    assert.equal(read(screen, 1, 1, 4), 'FUEL');
    assert.equal(read(screen, 17, 1, 4), 'HULL');
    assert.equal(read(screen, 2, 2, 4), '0000');
    for (const column of [0, 8, 16, 24]) assert.equal(read(screen, column, 3, 7), '000/000');
  }
});

test('unchanged fields are not redrawn, and a change reaches both buffers', () => {
  const { screen, cargo, update } = setUp();
  update();
  update();
  assert.equal(update(), 0);
  cargo.add(1);
  assert.deepEqual([update(), update(), update()], [1, 1, 0]);
  assert.equal(read(screen, 10, 2, 4), '0001');
  screen.swap();
  assert.equal(read(screen, 10, 2, 4), '0001');
});

test('nothing is written to the buffer on show', () => {
  const { screen, stats, cargo } = setUp();
  const panel = new Panel();
  panel.reset(screen);
  const before = [...screen.shown.bitmap];
  panel.update(screen, stats, cargo);
  assert.deepEqual([...screen.shown.bitmap], before);
});

test('delivered and required amounts stop at 999', () => {
  const { screen, stats, update } = setUp();
  stats.set16(s.STATS_DELIVERED + 6, 0x1234);
  stats.set16(s.STATS_REQUIRED + 6, 0x0057);
  update();
  assert.equal(read(screen, 24, 3, 7), '999/057');
});

test('bars fill from the left, a pixel to a step', () => {
  assert.equal(BAR_STEPS, BAR_CELLS * 8);
  const { screen, stats, update } = setUp();
  stats.set8(s.STATS_FUEL, 19);
  stats.set8(s.STATS_HULL, 0);
  update();
  assert.deepEqual(bar(screen.shown, 6), [0xff, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(bar(screen.shown, 22), Array(10).fill(0));
  stats.set8(s.STATS_FUEL, BAR_STEPS);
  update();
  assert.deepEqual(bar(screen.shown, 6), Array(10).fill(0xff));
});

test('the playfield is left alone, and each ore type has its own icon', () => {
  const { screen, update } = setUp();
  update();
  assert.ok(screen.shown.bitmap.slice(0, 160 * 32).every((byte) => byte === 0));
  const icons = [0, 8, 16, 24].map((column) => String(Array.from({ length: 8 }, (_, line) =>
    screen.shown.bitmap[(22 * 8 + line) * 32 + column])));
  assert.equal(new Set(icons).size, 4);
});
