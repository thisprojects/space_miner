import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Laser } from '../js/game/laser.js';
import { Ship } from '../js/game/ship.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { BLAST_RADIUS, LASER_SPEED } from '../js/game/constants.js';
import { TARGET_RING } from '../js/game/tables.js';
import {
  Screen, MAX_DOTS, RED, YELLOW, WHITE,
} from '../js/platform/screen.js';
import { drawTarget } from '../js/platform/render.js';

const input = (held = 0, pressed = 0) => {
  const made = new keys.Input();
  made.set8(keys.INPUT_HELD, held);
  made.set8(keys.INPUT_PRESSED, pressed);
  return made;
};
const L = input(keys.ACTION_LASER, keys.ACTION_LASER);

function setUp() {
  const ship = new Ship();
  ship.reset();
  return { ship, laser: new Laser() };
}
const blank = (screen) => screen.drawing.bitmap.every((value) => value === 0);

test('there is no mark until the laser has been used', () => {
  const { ship, laser } = setUp();
  laser.update(input(keys.ACTION_LEFT), ship);
  assert.equal(laser.marked, false);
  const screen = new Screen();
  drawTarget(screen, laser);
  assert.ok(blank(screen));
});

test('the cursor first appears ahead of the ship', () => {
  for (const [angle, x, y] of [[0, 128, 17], [8, 191, 80], [16, 128, 143], [24, 65, 80]]) {
    const { ship, laser } = setUp();
    ship.set8(s.SHIP_ANGLE, angle);
    laser.update(L, ship);
    assert.deepEqual([laser.on, laser.marked, laser.x, laser.y], [true, true, x, y], `${angle}`);
  }
});

test('the direction keys move the cursor and it wraps', () => {
  const { ship, laser } = setUp();
  laser.update(L, ship);
  laser.set8(s.LASER_X, 1);
  laser.set8(s.LASER_Y, 1);
  laser.update(input(keys.ACTION_LEFT | keys.ACTION_UP), ship);
  assert.deepEqual([laser.x, laser.y], [256 + 1 - LASER_SPEED, 160 + 1 - LASER_SPEED]);
  laser.update(input(keys.ACTION_RIGHT | keys.ACTION_DOWN), ship);
  assert.deepEqual([laser.x, laser.y], [1, 1]);
});

test('the mark stays put with the laser off, and is resumed from there', () => {
  const { ship, laser } = setUp();
  laser.update(L, ship);
  laser.update(input(keys.ACTION_RIGHT), ship);
  laser.update(L, ship); // off
  const mark = [laser.x, laser.y];
  laser.update(input(keys.ACTION_UP | keys.ACTION_LEFT), ship);
  assert.deepEqual([laser.on, laser.marked, laser.x, laser.y], [false, true, ...mark]);
  laser.update(L, ship); // on again
  assert.deepEqual([laser.on, laser.x, laser.y], [true, ...mark]);
});

test('with the laser on the ship cannot turn or thrust, but still drifts', () => {
  const { ship } = setUp();
  ship.set16(s.SHIP_DX, 256);
  ship.update(input(keys.ACTION_UP | keys.ACTION_RIGHT), true);
  assert.deepEqual([ship.angle, ship.thrusting, ship.s16(s.SHIP_DY)], [0, false, 0]);
  assert.equal(ship.x, 128);
  assert.ok(ship.u16(s.SHIP_X) > 128 << 8);
  ship.update(input(keys.ACTION_UP), false);
  assert.ok(ship.thrusting);
});

test('the ring marks the blast radius', () => {
  assert.equal(TARGET_RING.length, 16);
  for (let i = 0; i < TARGET_RING.length; i += 2) {
    const distance = Math.hypot(TARGET_RING[i], TARGET_RING[i + 1]);
    assert.ok(Math.abs(distance - BLAST_RADIUS) < 1, `dot ${i / 2}`);
  }
});

test('the target is erased completely, even across the edges', () => {
  for (const [x, y] of [[100, 80], [0, 0], [255, 159], [3, 158]]) {
    const { ship, laser } = setUp();
    laser.update(L, ship);
    laser.set8(s.LASER_X, x);
    laser.set8(s.LASER_Y, y);
    const screen = new Screen();
    drawTarget(screen, laser);
    assert.ok(!blank(screen));
    assert.equal(screen.drawing.boxCount, 0);
    assert.equal(screen.linePixels, 0);
    assert.ok(screen.drawing.bitmap.slice(160 * 32).every((value) => value === 0));
    screen.erase();
    assert.ok(blank(screen), `${x},${y}`);
  }
});

test('one dot too many clears the whole playfield', () => {
  const screen = new Screen();
  for (let i = 0; i <= MAX_DOTS; i++) screen.plotDot(i, i);
  screen.erase();
  assert.ok(blank(screen));
});

test('the target shows only while the laser is on, and the mark is kept', () => {
  const { ship, laser } = setUp();
  laser.update(L, ship);
  laser.update(L, ship); // off
  const screen = new Screen();
  drawTarget(screen, laser);
  assert.ok(blank(screen));
  assert.ok(laser.marked);
  laser.update(L, ship); // on again
  drawTarget(screen, laser);
  assert.ok(!blank(screen));
});

// The ink of the cell holding a playfield point.
const ink = (screen, x, y) => screen.drawing.attributes[(y >> 3) * 32 + (x >> 3)] & 7;

test('the cross is red and the ring yellow, until erased', () => {
  const { ship, laser } = setUp();
  laser.update(L, ship);
  laser.set8(s.LASER_X, 100);
  laser.set8(s.LASER_Y, 84);
  const screen = new Screen();
  drawTarget(screen, laser);
  assert.equal(ink(screen, 101, 84), RED);
  assert.equal(ink(screen, 100 + BLAST_RADIUS, 84), YELLOW);
  assert.equal(ink(screen, 140, 84), WHITE);
  screen.erase();
  assert.ok(screen.drawing.attributes.every((value) => value === WHITE));
});

test('colour wraps with the target, stays out of the panel and leaves neither screen', () => {
  for (const [x, y] of [[0, 0], [255, 159], [128, 155]]) {
    const { ship, laser } = setUp();
    laser.update(L, ship);
    laser.set8(s.LASER_X, x);
    laser.set8(s.LASER_Y, y);
    const screen = new Screen();
    for (let buffer = 0; buffer < 2; buffer++) {
      drawTarget(screen, laser);
      assert.ok(screen.drawing.attributes.slice(20 * 32).every((value) => value === WHITE));
      screen.swap();
    }
    for (let buffer = 0; buffer < 2; buffer++) {
      screen.clearPlayfield(); // as when the screen changes
      assert.ok(screen.drawing.attributes.every((value) => value === WHITE), `${x},${y}`);
      screen.swap();
    }
  }
});

test('the target can be drawn as a cross alone, for while an explosion ring shows', () => {
  const { ship, laser } = setUp();
  laser.update(L, ship);
  laser.set8(s.LASER_X, 100);
  laser.set8(s.LASER_Y, 84);
  const screen = new Screen();
  drawTarget(screen, laser, false);
  assert.equal(ink(screen, 101, 84), RED);
  assert.equal(ink(screen, 100 + BLAST_RADIUS, 84), WHITE);
  assert.ok(!screen.drawing.attributes.includes(YELLOW));
});
