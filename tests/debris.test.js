import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Debris } from '../js/game/debris.js';
import { Ship } from '../js/game/ship.js';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { DEBRIS_UPDATES, SAFE_UPDATES } from '../js/game/constants.js';
import { DEBRIS, DEBRIS_DOTS } from '../js/game/tables.js';
import { Screen, RED, WHITE } from '../js/platform/screen.js';
import { drawDebris, drawShip } from '../js/platform/render.js';

const blank = (screen) => screen.drawing.bitmap.every((value) => value === 0);
const red = (screen) => screen.drawing.attributes.filter((value) => (value & 7) === RED).length;

test('every piece flies further out each update, and then they are gone', () => {
  assert.equal(DEBRIS.length, DEBRIS_UPDATES * DEBRIS_DOTS * 2);
  for (let piece = 0; piece < DEBRIS_DOTS; piece++) {
    let previous = 0;
    for (let age = 0; age < DEBRIS_UPDATES; age++) {
      const at = (age * DEBRIS_DOTS + piece) * 2;
      const distance = Math.hypot(DEBRIS[at], DEBRIS[at + 1]);
      assert.ok(distance > previous, `${piece} at ${age}`);
      previous = distance;
    }
  }
  const debris = new Debris();
  debris.start(100, 80);
  for (let i = 1; i < DEBRIS_UPDATES; i++) debris.update();
  assert.ok(debris.active);
  debris.update();
  assert.equal(debris.active, false);
});

test('debris wraps, stays out of the panel and is erased', () => {
  for (const [x, y] of [[0, 0], [255, 159], [128, 150]]) {
    const debris = new Debris();
    debris.start(x, y);
    const screen = new Screen();
    while (debris.active) {
      screen.erase();
      drawDebris(screen, debris);
      assert.ok(!blank(screen));
      assert.ok(screen.drawing.bitmap.slice(160 * 32).every((value) => value === 0));
      debris.update();
    }
    screen.erase();
    assert.ok(blank(screen), `${x},${y}`);
  }
});

test('the ship flashes red only while it cannot be hit again', () => {
  const ship = new Ship();
  ship.reset();
  const shown = [];
  for (let safe = SAFE_UPDATES; safe >= 0; safe--) {
    ship.set8(s.SHIP_SAFE, safe);
    const screen = new Screen();
    drawShip(screen, ship);
    shown.push(red(screen) > 0 ? 1 : 0);
    screen.erase();
    assert.ok(screen.drawing.attributes.every((value) => value === WHITE));
  }
  assert.equal(shown.join(''), '11110000111100001111000010');
});

test('a collision in play throws debris from the ship, and only a collision', () => {
  const game = new Game(new Random());
  const space = new keys.Input();
  space.set8(keys.INPUT_PRESSED, keys.ACTION_FIRE);
  game.update(space);
  game.update(space); // the first zone
  game.update(space); // its screen
  game.asteroids.clear();
  const still = new keys.Input();
  game.update(still);
  assert.equal(game.debris.active, false);
  const asteroid = game.asteroids.allocate();
  asteroid.set16(s.AST_X, 128 << 8);
  asteroid.set16(s.AST_Y, 80 << 8);
  asteroid.set8(s.AST_MASK, 0x0f);
  asteroid.set8(s.AST_SPIN_TIMER, 9);
  game.update(still);
  assert.deepEqual([game.debris.active, game.debris.x, game.debris.y, game.debris.age],
    [true, 128, 80, 0]);
});
