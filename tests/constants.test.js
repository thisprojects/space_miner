// Smoke test: game/ modules load outside the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_WIDTH, SCREEN_HEIGHT, UPDATE_HZ } from '../js/game/constants.js';

test('constants match the settled decisions', () => {
  assert.equal(SCREEN_WIDTH, 256);
  assert.equal(SCREEN_HEIGHT, 192);
  assert.equal(UPDATE_HZ, 25);
});
