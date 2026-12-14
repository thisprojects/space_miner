import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASTEROID_SHAPE, ASTEROID_OUTLINES, ASTEROID_VERTICES,
} from '../js/game/tables.js';

const outlines = [...Array(ASTEROID_OUTLINES).keys()];
const angles = [...Array(32).keys()];

// The vertices of one quarter outline at one angle step.
const quarter = (outline, angle) => {
  const first = ((outline * 32 + (angle & 31)) * ASTEROID_VERTICES) * 2;
  return Array.from({ length: ASTEROID_VERTICES },
    (_, i) => [ASTEROID_SHAPE[first + i * 2], ASTEROID_SHAPE[first + i * 2 + 1]]);
};

test('the table has four outlines of five vertices at 32 angles', () => {
  assert.equal(ASTEROID_OUTLINES, 4);
  assert.equal(ASTEROID_VERTICES, 5);
  assert.equal(ASTEROID_SHAPE.length, 1280);
});

test('every outline starts and ends 16 pixels out, on the two axes', () => {
  for (const outline of outlines) {
    const points = quarter(outline, 0);
    assert.deepEqual([points[0], points.at(-1)], [[0, -16], [16, 0]]);
  }
});

test('a quarter turn is exactly eight angle steps', () => {
  for (const outline of outlines) {
    for (const angle of angles) {
      assert.deepEqual(quarter(outline, angle + 8), quarter(outline, angle).map(([x, y]) => [0 - y, x]));
    }
  }
});

test('any quarter joins any other with no gap, at every angle', () => {
  for (const first of outlines) {
    for (const next of outlines) {
      for (const angle of angles) {
        assert.deepEqual(quarter(first, angle).at(-1), quarter(next, angle + 8)[0]);
      }
    }
  }
});

test('nothing reaches further than 16 pixels along either axis', () => {
  assert.ok(ASTEROID_SHAPE.every((value) => value >= -16 && value <= 16));
});
