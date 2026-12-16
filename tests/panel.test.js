import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Panel, FIELDS, BAR_CELLS } from '../js/platform/panel.js';
import { Screen } from '../js/platform/screen.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';
import { Stats } from '../js/game/stats.js';
import { Cargo } from '../js/game/ore.js';
import * as s from '../js/game/structs.js';
import { FLASH_FUEL, FLASH_HULL } from '../js/game/constants.js';
import { RED, CYAN, GREEN, PANEL_ROW } from '../js/platform/screen.js';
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
    for (const column of [4, 12, 20, 28]) assert.equal(read(screen, column, 2, 2), '00');
  }
});

test('unchanged fields are not redrawn, and a change reaches both buffers', () => {
  const { screen, stats, cargo, update } = setUp();
  stats.set16(s.STATS_REQUIRED + 2, 0x0012);
  update();
  update();
  assert.equal(update(), 0);
  cargo.add(1);
  assert.deepEqual([update(), update(), update()], [1, 1, 0]);
  assert.equal(read(screen, 12, 2, 2), '11');
  screen.swap();
  assert.equal(read(screen, 12, 2, 2), '11');
});

test('nothing is written to the buffer on show', () => {
  const { screen, stats, cargo } = setUp();
  const panel = new Panel();
  panel.reset(screen);
  const before = [...screen.shown.bitmap];
  panel.update(screen, stats, cargo);
  assert.deepEqual([...screen.shown.bitmap], before);
});

test('the ore row counts down, stays put on delivery and stops at zero', () => {
  const { screen, stats, cargo, update } = setUp();
  stats.set16(s.STATS_REQUIRED + 6, 0x0010);
  const shows = () => {
    update();
    return read(screen, 28, 2, 2);
  };
  assert.equal(shows(), '10');
  cargo.add(3);
  assert.equal(shows(), '09');
  cargo.clear(); // handed over: the same number still to find
  stats.set16(s.STATS_DELIVERED + 6, 0x0001);
  assert.equal(shows(), '09');
  for (let i = 0; i < 12; i++) cargo.add(3);
  assert.equal(shows(), '00');
});

test('the last panel row is empty', () => {
  const { screen, update } = setUp();
  update();
  assert.ok(screen.shown.bitmap.slice(184 * 32).every((byte) => byte === 0));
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
  const icons = [2, 10, 18, 26].map((column) => String(Array.from({ length: 8 }, (_, line) =>
    screen.shown.bitmap[(22 * 8 + line) * 32 + column])));
  assert.equal(new Set(icons).size, 4);
});

test('a low bar and its label are red while the flash says so', () => {
  const { screen, stats, cargo } = setUp();
  const panel = new Panel();
  panel.reset(screen);
  // The ink of the fuel and hull labels and bars, after an update with `flash`.
  const inks = (flash) => {
    panel.update(screen, stats, cargo, flash);
    return [1, 15, 17, 31].map((column) => screen.drawing.attributes[(PANEL_ROW + 1) * 32 + column] & 7);
  };
  assert.deepEqual(inks(0), [CYAN, CYAN, GREEN, GREEN]);
  assert.deepEqual(inks(FLASH_FUEL), [RED, RED, GREEN, GREEN]);
  assert.deepEqual(inks(FLASH_HULL), [CYAN, CYAN, RED, RED]);
  assert.deepEqual(inks(FLASH_FUEL | FLASH_HULL), [RED, RED, RED, RED]);
  assert.deepEqual(inks(0), [CYAN, CYAN, GREEN, GREEN]);
});
