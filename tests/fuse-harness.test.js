import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waitClock } from '../tools/fuse/harness.js';

// A clock that reads each of `times` in turn.
const reading = (times) => () => times.shift();

test('waiting is counted as it passes', () => {
  const waited = waitClock(reading([1000, 1500, 2200, 3000]));
  assert.deepEqual([waited(), waited(), waited()], [500, 1200, 2000]);
});

test('time asleep does not count against a run', () => {
  // Two looks, then the machine sleeps for 17 minutes, then one more.
  const waited = waitClock(reading([0, 600, 1200, 1022200, 1022800]));
  assert.deepEqual([waited(), waited(), waited(), waited()], [600, 1200, 4200, 4800]);
});
