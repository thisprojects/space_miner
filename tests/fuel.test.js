import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../js/game/ship.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import {
  BAR_STEPS, FUEL_MAX, FUEL_BAR_SHIFT, FUEL_THRUST_USE,
} from '../js/game/constants.js';

const held = (actions) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, actions);
  return input;
};
function ship(fuel = FUEL_MAX) {
  const made = new Ship();
  made.reset();
  made.set16(s.SHIP_FUEL, fuel);
  return made;
}

test('a new ship has a full tank and a full bar', () => {
  const made = new Ship();
  made.reset();
  assert.equal(made.fuel, FUEL_MAX);
  assert.equal(made.fuelBar, BAR_STEPS);
  assert.equal(FUEL_MAX, BAR_STEPS << FUEL_BAR_SHIFT);
});

test('only thrust uses fuel', () => {
  const made = ship();
  for (const actions of [0, keys.ACTION_LEFT, keys.ACTION_RIGHT, keys.ACTION_FIRE,
    keys.ACTION_LASER, keys.ACTION_DOWN]) made.update(held(actions));
  made.update(held(keys.ACTION_UP), true); // the laser has the keys
  assert.equal(made.fuel, FUEL_MAX);
  made.update(held(keys.ACTION_UP));
  made.update(held(keys.ACTION_UP));
  assert.equal(made.fuel, FUEL_MAX - 2 * FUEL_THRUST_USE);
});

test('it stops at zero, and then the engine does nothing', () => {
  const made = ship(1);
  made.update(held(keys.ACTION_UP));
  assert.equal(made.fuel, 0);
  assert.ok(made.thrusting);
  const speed = made.s16(s.SHIP_DY);
  made.update(held(keys.ACTION_UP));
  assert.equal(made.fuel, 0);
  assert.equal(made.thrusting, false);
  assert.ok(Math.abs(made.s16(s.SHIP_DY)) < Math.abs(speed), 'only drag');
});

test('on reserve the ship still drifts and turns', () => {
  const made = ship(0);
  made.set16(s.SHIP_DX, 256);
  made.update(held(keys.ACTION_UP | keys.ACTION_RIGHT));
  assert.equal(made.angle, 1);
  assert.ok(made.u16(s.SHIP_X) > 128 << 8);
});

test('the bar is empty only when the tank is', () => {
  assert.equal(ship(0).fuelBar, 0);
  assert.equal(ship(1).fuelBar, 1);
  assert.equal(ship(16).fuelBar, 1);
  assert.equal(ship(17).fuelBar, 2);
});
