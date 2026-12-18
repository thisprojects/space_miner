import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../js/game/ship.js';
import { Input, INPUT_HELD, ACTION_UP, ACTION_LEFT, ACTION_RIGHT } from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { SHIP_MAX_SPEED, SHIP_RADIUS } from '../js/game/constants.js';
import { Screen } from '../js/platform/screen.js';
import { drawShip } from '../js/platform/render.js';

const holding = (actions) => {
  const input = new Input();
  input.set8(INPUT_HELD, actions);
  return input;
};
const NOTHING = holding(0);
const newShip = () => {
  const ship = new Ship();
  ship.reset();
  return ship;
};
const speed = (ship) => [ship.s16(s.SHIP_DX), ship.s16(s.SHIP_DY)];
const run = (ship, input, updates) => {
  for (let i = 0; i < updates; i++) ship.update(input);
};

test('a new ship is at rest in the middle, pointing up', () => {
  const ship = newShip();
  run(ship, NOTHING, 100);
  assert.deepEqual([ship.x, ship.y, ship.angle, ...speed(ship)], [128, 80, 0, 0, 0]);
});

test('a full turn takes 32 updates, either way', () => {
  for (const [action, afterOne] of [[ACTION_RIGHT, 1], [ACTION_LEFT, 31]]) {
    const ship = newShip();
    ship.update(holding(action));
    assert.equal(ship.angle, afterOne);
    run(ship, holding(action), 31);
    assert.equal(ship.angle, 0);
  }
});

test('thrust pushes the way the ship points, equally at every angle', () => {
  const push = (angle) => {
    const ship = newShip();
    ship.set8(s.SHIP_ANGLE, angle);
    ship.update(holding(ACTION_UP));
    assert.ok(ship.thrusting);
    return speed(ship);
  };
  assert.deepEqual(push(0), [0, -31]);
  assert.deepEqual(push(8), [31, 0]);
  assert.deepEqual(push(16), [0, 31]);
  assert.deepEqual(push(24), [-31, 0]);
  for (let angle = 0; angle < 16; angle++) {
    assert.deepEqual(push(angle + 16), push(angle).map((v) => 0 - v));
  }
});

test('drag brings every speed to a complete stop, the same in both directions', () => {
  for (const start of [1, 5, 63, 64, 200, SHIP_MAX_SPEED]) {
    const ship = newShip();
    ship.set16(s.SHIP_DX, start);
    ship.set16(s.SHIP_DY, -start);
    let previous = start;
    let updates = 0;
    while (previous > 0) {
      ship.update(NOTHING);
      const [dx, dy] = speed(ship);
      assert.equal(dy, 0 - dx);
      assert.ok(dx < previous && dx >= 0);
      previous = dx;
      assert.ok(++updates < 300);
    }
    assert.ok(!ship.thrusting);
  }
});

test('the ship drifts a long way after the engine stops', () => {
  const ship = newShip();
  ship.set8(s.SHIP_ANGLE, 8);
  run(ship, holding(ACTION_UP), 40);
  run(ship, NOTHING, 50); // two seconds later
  assert.ok(speed(ship)[0] > 100);
});

test('speed never exceeds the limit on either axis', () => {
  const ship = newShip();
  for (const angle of [4, 20]) {
    ship.set8(s.SHIP_ANGLE, angle);
    for (let i = 0; i < 200; i++) {
      ship.update(holding(ACTION_UP));
      assert.ok(speed(ship).every((v) => Math.abs(v) <= SHIP_MAX_SPEED));
    }
  }
});

test('position wraps at all four edges', () => {
  const after = (x, y, dx, dy) => {
    const ship = newShip();
    ship.set16(s.SHIP_X, x << 8);
    ship.set16(s.SHIP_Y, y << 8);
    ship.set16(s.SHIP_DX, dx);
    ship.set16(s.SHIP_DY, dy);
    ship.update(holding(ACTION_UP)); // thrusting up, so no drag on x
    return [ship.u16(s.SHIP_X) >> 8, ship.u16(s.SHIP_Y) >> 8];
  };
  assert.equal(after(255, 80, 512, 0)[0], 1);
  assert.equal(after(0, 80, -256, 0)[0], 255);
  assert.equal(after(10, 159, 0, 512)[1], 0); // thrust takes 31 off the speed
  assert.equal(after(10, 0, 0, -256)[1], 158);
});

test('the outline stays inside its erase box at every angle', () => {
  const ship = newShip();
  for (let angle = 0; angle < 32; angle++) {
    ship.set8(s.SHIP_ANGLE, angle);
    const screen = new Screen();
    drawShip(screen, ship);
    assert.ok(screen.linePixels > 0 && screen.linePixels < 100);
    for (let i = 0; i < screen.drawing.bitmap.length; i++) {
      for (let bit = 0; bit < 8; bit++) {
        if (!(screen.drawing.bitmap[i] & (0x80 >> bit))) continue;
        assert.ok(Math.abs((i % 32) * 8 + bit - 128) <= SHIP_RADIUS);
        assert.ok(Math.abs(Math.floor(i / 32) - 80) <= SHIP_RADIUS);
      }
    }
    screen.erase();
    assert.ok(screen.drawing.bitmap.every((value) => value === 0));
  }
});
