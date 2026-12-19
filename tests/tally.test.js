import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { EFFECT_TABLE } from '../js/game/tables.js';
import { STATE_RETURNING, STATE_MENU, STATE_TALLY } from '../js/game/state.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import {
  RETURN_SECONDS, UPDATE_HZ, TALLY_STEP, TALLY_PAUSE, EFFECT_COIN, EFFECT_LEVEL_COMPLETE,
} from '../js/game/constants.js';
import { Screen, PANEL_ROW } from '../js/platform/screen.js';
import { Panel } from '../js/platform/panel.js';
import { drawTallyScreen, drawTallyNumbers } from '../js/platform/tally.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const NOTHING = press(0);
const SPACE = press(keys.ACTION_FIRE);
const M = press(keys.ACTION_MOTHERSHIP);

// A game that has just returned with `aboard` of each type, where the level asks for
// `required` of each.
function returned(aboard, required = 9) {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  for (let type = 0; type < 4; type++) {
    game.stats.set16(s.STATS_REQUIRED + type * 2, required);
    for (let i = 0; i < aboard[type]; i++) game.cargo.add(type);
  }
  game.update(M);
  for (let i = 0; i < RETURN_SECONDS * UPDATE_HZ; i++) {
    game.asteroids.clear();
    game.update(NOTHING);
  }
  return game;
}

// Updates until the tally is done. Returns the updates on which a lot was counted.
function count(game) {
  const lots = [];
  for (let update = 1; !game.tally.done; update++) {
    assert.ok(update < 2000, 'the count ends');
    game.update(NOTHING);
    if (game.tally.u8(s.TALLY_LOT)) lots.push(update);
  }
  return lots;
}

const counts = (tally) => [0, 1, 2, 3].map((type) => tally.count(type));
const credits = (tally) => [0, 1, 2, 3].map((type) => tally.credits(type));

test('a return with ore shows the countdown, already paid', () => {
  const game = returned([2, 0, 3, 0]);
  assert.equal(game.state.current, STATE_TALLY);
  assert.deepEqual(counts(game.tally), [2, 0, 3, 0]);
  assert.equal(game.stats.credits, 0x000050);
  assert.equal(game.tally.total, 0);
});

test('with nothing aboard the mothership screen opens at once', () => {
  assert.equal(returned([0, 0, 0, 0]).state.current, STATE_MENU);
});

test('the types count one at a time, a piece a step, skipping those with none', () => {
  const game = returned([2, 0, 3, 0]);
  const seen = [];
  while (!game.tally.done) {
    game.update(NOTHING);
    if (game.tally.u8(s.TALLY_LOT)) seen.push([counts(game.tally), credits(game.tally)]);
  }
  assert.deepEqual(seen, [
    [[1, 0, 3, 0], [0x10, 0, 0, 0]],
    [[0, 0, 3, 0], [0x20, 0, 0, 0]],
    [[0, 0, 2, 0], [0x20, 0, 0x10, 0]],
    [[0, 0, 1, 0], [0x20, 0, 0x20, 0]],
    [[0, 0, 0, 0], [0x20, 0, 0x30, 0]],
  ]);
});

test('a step every few updates, with a longer pause before each type', () => {
  const [first, second, third, fourth] = count(returned([2, 2, 0, 0]));
  assert.equal(first, TALLY_PAUSE);
  assert.equal(second - first, TALLY_STEP);
  assert.equal(third - second, TALLY_PAUSE);
  assert.equal(fourth - third, TALLY_STEP);
});

test('the bonus is counted last, in one lot, and the total is what was paid', () => {
  const game = returned([3, 2, 2, 2], 2);
  const lots = count(game);
  assert.equal(lots.length, 3 + 2 + 2 + 2 + 1);
  assert.equal(game.tally.bonus, 0x000100);
  assert.equal(game.tally.total, 0x000190);
  assert.equal(game.tally.total, game.stats.credits);
});

test('more than 99 pieces, and more than 9999 credits in a row', () => {
  const game = returned([0, 0, 0, 0]);
  game.cargo.set16(s.CARGO_COUNTS, 0x1234);
  game.state.set8(s.STATE_CURRENT, STATE_RETURNING);
  game.dock();
  game.update(SPACE);
  assert.equal(game.tally.credits(0), 0x012340);
  assert.equal(game.tally.total, game.stats.credits);
});

test('space jumps to the end from any point, and a second press moves on', () => {
  for (const before of [0, TALLY_PAUSE, 40]) {
    const game = returned([3, 4, 0, 5]);
    for (let i = 0; i < before; i++) game.update(NOTHING);
    game.update(SPACE);
    assert.equal(game.state.current, STATE_TALLY);
    assert.ok(game.tally.done);
    assert.deepEqual(counts(game.tally), [0, 0, 0, 0]);
    assert.equal(game.tally.total, 0x000120);
    for (let i = 0; i < 100; i++) game.update(NOTHING); // it waits
    assert.equal(game.state.current, STATE_TALLY);
    game.update(SPACE);
    assert.equal(game.state.current, STATE_MENU);
    assert.equal(game.stats.credits, 0x000120, 'skipping changes nothing paid');
  }
});

test('each lot plays the coin, and the level sound waits for the menu', () => {
  const game = returned([1, 1, 1, 1], 1);
  const effects = new Effects();
  effects.reset();
  const heard = () => {
    updateEvents(game.heard, effects, EFFECT_TABLE, game);
    const playing = [0, 1, 2]
      .map((c) => effects.u8(s.SND_CHANNELS + c * s.CHAN_SIZE + s.CHAN_EFFECT) - 1)
      .filter((id) => id >= 0);
    effects.update(EFFECT_TABLE);
    return playing;
  };
  heard();
  let coins = 0;
  while (!game.tally.done) {
    game.update(NOTHING);
    if (heard().includes(EFFECT_COIN) && game.tally.u8(s.TALLY_LOT)) coins++;
  }
  assert.equal(coins, 5, 'four pieces and the bonus');
  game.update(SPACE);
  assert.ok(heard().includes(EFFECT_LEVEL_COMPLETE));
});

test('the coin ends before the next step, so every step beeps', () => {
  assert.ok(EFFECT_TABLE[EFFECT_COIN * 8 + s.FX_LENGTH] < TALLY_STEP);
});

// The text on the screen at a cell.
function read(screen, column, row, length) {
  return Array.from({ length }, (_, i) => {
    const cell = String(Array.from({ length: 8 }, (__, line) => (
      screen.drawing.bitmap[(row * 8 + line) * 32 + column + i])));
    for (let code = FONT_FIRST; code < FONT_FIRST + FONT.length / 8; code++) {
      const at = (code - FONT_FIRST) * 8;
      if (String(Array.from(FONT.subarray(at, at + 8))) === cell) return String.fromCharCode(code);
    }
    return '#';
  }).join('');
}

test('the screen shows each count and its credits, and the panel comes back after', () => {
  const game = returned([2, 0, 3, 0]);
  const screen = new Screen();
  const panel = new Panel();
  panel.reset(screen);
  panel.update(screen, game.stats, game.cargo);
  screen.clearPanel();
  drawTallyScreen(screen);
  drawTallyNumbers(screen, game.tally);
  assert.equal(read(screen, 9, 3, 13), 'ORE DELIVERED');
  assert.equal(read(screen, 12, 5, 3), 'ORE');
  assert.equal(read(screen, 18, 5, 7), 'CREDITS');
  assert.equal(read(screen, 11, 7, 4), '0002');
  assert.equal(read(screen, 19, 7, 6), '000000');
  assert.equal(read(screen, 1, PANEL_ROW, 7), '       ', 'the panel is hidden');
  game.update(SPACE);
  drawTallyNumbers(screen, game.tally);
  assert.equal(read(screen, 11, 11, 4), '0000');
  assert.equal(read(screen, 19, 11, 6), '000030');
  assert.equal(read(screen, 19, 18, 6), '000050');
  screen.clearPanel();
  panel.frame(screen);
  assert.ok(panel.update(screen, game.stats, game.cargo) > 0, 'its values are drawn again');
  assert.equal(read(screen, 1, PANEL_ROW, 7), 'CREDITS');
});
