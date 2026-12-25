import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../js/game/state.js';
import { STATE_CURRENT } from '../js/game/structs.js';

const DIAGRAM = [
  [s.STATE_TITLE, [s.STATE_PLAYING, s.STATE_MAP]],
  [s.STATE_PLAYING, [s.STATE_RETURNING, s.STATE_OVER]],
  [s.STATE_RETURNING, [s.STATE_MENU, s.STATE_TALLY, s.STATE_OVER]],
  [s.STATE_TALLY, [s.STATE_MENU]],
  [s.STATE_MENU, [s.STATE_PLAYING, s.STATE_BUILD, s.STATE_MAP]],
  [s.STATE_MAP, [s.STATE_PLAYING, s.STATE_MENU]],
  [s.STATE_BUILD, [s.STATE_MENU]],
  [s.STATE_OVER, [s.STATE_TITLE, s.STATE_MAP]], // MAP: CONTINUE from the held password
];

test('only the changes in the diagram can happen', () => {
  for (const [from, allowed] of DIAGRAM) {
    for (let to = 0; to < s.STATE_COUNT; to++) {
      const state = new s.State();
      state.set8(STATE_CURRENT, from);
      assert.equal(state.change(to), allowed.includes(to), `${from} to ${to}`);
      assert.equal(state.current, allowed.includes(to) ? to : from);
    }
  }
});

test('waiting counts updates, and a change starts the count again', () => {
  const state = new s.State();
  assert.deepEqual([state.wait(3), state.wait(3), state.wait(3)], [false, false, true]);
  state.change(s.STATE_PLAYING);
  assert.equal(state.wait(3), false);
});
