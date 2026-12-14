import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as game from '../js/game/input.js';
import { Keyboard, KEY_ACTIONS } from '../js/platform/input.js';

const bytes = (keyboard, input) => {
  keyboard.read(input);
  return [...input.bytes];
};

test('the eight actions use one bit each', () => {
  const actions = Object.values(KEY_ACTIONS);
  assert.equal(actions.length, 8);
  assert.equal(actions.reduce((all, action) => all | action, 0), 0xff);
});

test('a held key stays held and is pressed once', () => {
  const keyboard = new Keyboard();
  const input = new game.Input();
  keyboard.keyDown('KeyW');
  assert.deepEqual(bytes(keyboard, input), [game.ACTION_UP, game.ACTION_UP]);
  keyboard.keyDown('KeyW'); // auto-repeat
  assert.deepEqual(bytes(keyboard, input), [game.ACTION_UP, 0]);
  keyboard.keyUp('KeyW');
  assert.deepEqual(bytes(keyboard, input), [0, 0]);
});

test('a tap shorter than an update is not lost', () => {
  const keyboard = new Keyboard();
  const input = new game.Input();
  keyboard.keyDown('Space');
  keyboard.keyUp('Space');
  assert.deepEqual(bytes(keyboard, input), [game.ACTION_FIRE, game.ACTION_FIRE]);
  assert.deepEqual(bytes(keyboard, input), [0, 0]);
});

test('several keys at once', () => {
  const keyboard = new Keyboard();
  const input = new game.Input();
  for (const code of ['KeyA', 'Space', 'KeyL']) keyboard.keyDown(code);
  keyboard.read(input);
  assert.ok(input.isHeld(game.ACTION_LEFT));
  assert.ok(input.wasPressed(game.ACTION_FIRE));
  assert.ok(input.isHeld(game.ACTION_LASER));
  assert.ok(!input.isHeld(game.ACTION_RIGHT));
});

test('losing focus releases every key', () => {
  const keyboard = new Keyboard();
  const input = new game.Input();
  keyboard.keyDown('KeyD');
  keyboard.read(input);
  keyboard.releaseAll();
  assert.deepEqual(bytes(keyboard, input), [0, 0]);
});

test('other keys are ignored, including the development keys', () => {
  const keyboard = new Keyboard();
  for (const code of ['KeyP', 'Period', 'KeyO', 'Enter', 'toString']) {
    assert.equal(keyboard.keyDown(code), false, code);
    assert.equal(keyboard.keyUp(code), false, code);
  }
});
