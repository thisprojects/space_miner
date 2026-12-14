import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Clock, UPDATE_MS, OVERRUN_MS } from '../js/platform/clock.js';

// Ticks the clock as a display of the given refresh rate would, returning update times.
function run(refreshHz, seconds, overBudget = false) {
  const times = [];
  let now = 0;
  const clock = new Clock(() => {
    times.push(now);
    return overBudget;
  });
  for (let frame = 0; frame < refreshHz * seconds; frame++) {
    now = (frame * 1000) / refreshHz;
    clock.tick(now);
  }
  return times;
}

test('25 updates a second at any refresh rate', () => {
  for (const hz of [50, 60, 75, 120, 144]) {
    const count = run(hz, 10).length;
    assert.ok(Math.abs(count - 250) <= 1, `${hz} Hz gave ${count}`);
  }
});

test('over budget updates last 60 ms', () => {
  assert.equal(UPDATE_MS + OVERRUN_MS, 60);
  const count = run(100, 6, true).length;
  assert.ok(Math.abs(count - 100) <= 1, `gave ${count}`);
});

test('an overrun delays only the next update', () => {
  let over = true;
  let count = 0;
  const clock = new Clock(() => {
    count++;
    return over;
  });
  clock.tick(0);
  assert.equal(clock.overrun, true);
  over = false;
  clock.tick(59);
  assert.equal(count, 1);
  clock.tick(60);
  assert.equal(count, 2);
  assert.equal(clock.overrun, false);
  clock.tick(100);
  assert.equal(count, 3);
});

test('no catching up after a gap', () => {
  let count = 0;
  const clock = new Clock(() => {
    count++;
    return false;
  });
  clock.tick(0);
  clock.tick(5000);
  assert.equal(count, 2);
  clock.tick(5001);
  clock.tick(5039);
  assert.equal(count, 2);
  clock.tick(5040);
  assert.equal(count, 3);
});

test('pause and single step', () => {
  let count = 0;
  const clock = new Clock(() => {
    count++;
    return false;
  });
  clock.step(); // ignored while running
  clock.tick(0);
  assert.equal(count, 1);

  clock.togglePause();
  clock.tick(1000);
  assert.equal(count, 1);
  clock.step();
  clock.tick(1001);
  clock.tick(1002);
  assert.equal(count, 2);

  clock.step();
  clock.togglePause(); // resuming drops a pending step
  clock.tick(2000);
  clock.tick(2001);
  assert.equal(count, 3);
});
