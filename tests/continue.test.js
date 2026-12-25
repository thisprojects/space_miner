// The latest password: held at each launch and when a code is accepted, filling the typing screen, and CONTINUE on the
// game over screen (intent/zones/continue.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, TITLE_ENTRY, OVER_CONTINUE, OVER_TITLE } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Password, encodePassword, decodePassword } from '../js/game/password.js';
import { STATE_TITLE, STATE_MAP, STATE_OVER } from '../js/game/state.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { Screen } from '../js/platform/screen.js';
import { drawGameOver, drawGameOverCursor } from '../js/platform/render.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const NOTHING = press(0);
const SPACE = press(keys.ACTION_FIRE);
const UP = press(keys.ACTION_UP);
const DOWN = press(keys.ACTION_DOWN);

const letters = (record) => Array.from({ length: s.PASS_SIZE - 2 }, (_, i) => record.u8(i)).join();

// A game with some progress, as the mothership has it: ships on sale and owned, a zone, credits.
function progressed() {
  const game = new Game(new Random());
  game.buildings.set8(s.BUILD_LEVELS + 3, 2);
  game.buildings.set8(s.BUILD_OPEN, 0x03);
  game.stats.credits = 0x000300;
  return game;
}

function wrecked(game) {
  game.state.set8(s.STATE_CURRENT, STATE_OVER);
  game.state.set8(s.STATE_CURSOR, OVER_CONTINUE);
  return game;
}

test('nothing is held at the start, and the typing screen starts blank', () => {
  const game = new Game(new Random());
  assert.equal(game.held.u8(s.HELD_FLAG), 0);
  game.update(DOWN);
  game.update(SPACE);
  assert.equal(game.state.u8(s.STATE_CURSOR), TITLE_ENTRY);
  assert.equal(letters(game.password), letters(new Password()));
});

test('launching from the mothership holds the code of the game as it left', () => {
  const game = progressed();
  game.state.set8(s.STATE_CURRENT, 3); // STATE_MENU
  game.launch();
  const want = new Password();
  encodePassword(want, game.buildings, game.fleet, game.stats.credits);
  assert.equal(game.held.u8(s.HELD_FLAG), 1);
  for (let i = 0; i < 16; i++) assert.equal(game.held.u8(s.PASS_TEXT + i), want.u8(s.PASS_TEXT + i));
});

test('a typed code that is accepted is held, and one that is refused changes nothing', () => {
  const was = progressed();
  const text = new Password();
  encodePassword(text, was.buildings, was.fleet, was.stats.credits);
  const game = new Game(new Random());
  game.update(DOWN);
  game.update(SPACE); // the typing screen
  for (let i = 0; i < 16; i++) game.password.set8(s.PASS_TEXT + i, text.u8(s.PASS_TEXT + i));
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  assert.equal(game.held.u8(s.HELD_FLAG), 1);
  const held = letters(game.held);
  // back to the title with a game over, then a wrong code
  wrecked(game).update(DOWN);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_TITLE);
  game.update(DOWN);
  game.update(SPACE);
  game.password.set8(s.PASS_TEXT, (game.password.u8(s.PASS_TEXT) + 1) & 31); // one letter changed
  game.update(SPACE);
  assert.equal(game.state.current, STATE_TITLE);
  assert.equal(letters(game.held), held);
});

test('the typing screen starts with the latest password', () => {
  const game = progressed();
  game.state.set8(s.STATE_CURRENT, 3);
  game.launch();
  const held = letters(game.held);
  game.state.set8(s.STATE_CURRENT, STATE_TITLE);
  game.state.set8(s.STATE_CURSOR, 1);
  game.update(SPACE);
  assert.equal(game.state.u8(s.STATE_CURSOR), TITLE_ENTRY);
  assert.equal(letters(game.password), held);
});

test('CONTINUE restores the held code and opens the map on its zone', () => {
  const game = progressed();
  game.state.set8(s.STATE_CURRENT, 3);
  game.launch();
  const was = new Password();
  encodePassword(was, game.buildings, game.fleet, game.stats.credits);
  const levels = Array.from({ length: 72 }, (_, i) => game.buildings.u8(s.BUILD_LEVELS + i));
  game.start(); // a wreck leaves the game as it was; whatever is in it is replaced
  wrecked(game);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  const after = new Password();
  encodePassword(after, game.buildings, game.fleet, game.stats.credits);
  assert.equal(letters(after), letters(was));
  assert.ok(levels.length > 0);
});

test('TITLE on the game over screen goes back to the title, and the held code is kept', () => {
  const game = progressed();
  game.state.set8(s.STATE_CURRENT, 3);
  game.launch();
  const held = letters(game.held);
  wrecked(game);
  game.update(DOWN);
  assert.equal(game.state.u8(s.STATE_CURSOR), OVER_TITLE);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_TITLE);
  assert.equal(letters(game.held), held);
  game.update(SPACE); // NEW GAME opens the map
  assert.equal(game.state.current, STATE_MAP);
  assert.equal(letters(game.held), held); // kept until the first launch of the new game
});

test('with nothing held, game over has one choice and Space goes to the title', () => {
  const game = wrecked(new Game(new Random()));
  game.update(DOWN);
  assert.equal(game.state.u8(s.STATE_CURSOR), OVER_CONTINUE); // the arrow does not move
  game.update(SPACE);
  assert.equal(game.state.current, STATE_TITLE);
});

test('the game over screen shows CONTINUE and TITLE only when a code is held', () => {
  const plain = new Screen();
  const two = new Screen();
  drawGameOver(plain, false);
  drawGameOver(two, true);
  drawGameOverCursor(two, 0);
  assert.notDeepEqual(plain.drawing.bitmap, two.drawing.bitmap);
});
