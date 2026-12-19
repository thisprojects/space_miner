import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { STATE_TITLE, STATE_PLAYING, STATE_OVER } from '../js/game/state.js';
import { Random } from '../js/game/random.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { GAME_OVER_DELAY, HULL_MAX, FUEL_MAX } from '../js/game/constants.js';

const input = (held = 0, pressed = 0) => {
  const made = new keys.Input();
  made.set8(keys.INPUT_HELD, held);
  made.set8(keys.INPUT_PRESSED, pressed);
  return made;
};
const NOTHING = input();
const SPACE = input(keys.ACTION_FIRE, keys.ACTION_FIRE);
const newGame = () => new Game(new Random());

test('the title screen waits for space, and nothing moves', () => {
  const game = newGame();
  const before = [...game.asteroids.bytes];
  for (let i = 0; i < 20; i++) game.update(input(keys.ACTION_UP));
  assert.equal(game.state.current, STATE_TITLE);
  assert.deepEqual([...game.asteroids.bytes], before);
  game.update(SPACE);
  game.update(SPACE); // the zone
  game.update(SPACE); // its screen
  assert.equal(game.state.current, STATE_PLAYING);
  assert.equal(game.rockets.activeCount(), 0, 'the same press does not fire');
});

test('the game is over a short while after the ship is destroyed', () => {
  const game = newGame();
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  game.ship.damage(HULL_MAX);
  for (let i = 1; i < GAME_OVER_DELAY; i++) game.update(SPACE);
  assert.equal(game.state.current, STATE_PLAYING);
  game.update(NOTHING);
  assert.equal(game.state.current, STATE_OVER);
});

test('starting a game asks for ore of each type', () => {
  const game = newGame();
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  for (let type = 0; type < 4; type++) {
    assert.ok(game.stats.u16(s.STATS_REQUIRED + type * 2) >= 2);
  }
});

test('a new game starts with everything reset', () => {
  const game = newGame();
  game.update(SPACE);
  game.update(SPACE); // the first zone
  game.update(SPACE); // its screen
  game.cargo.add(1);
  game.stats.set16(s.STATS_CREDITS, 0x1234);
  for (let i = 0; i < 30; i++) game.update(input(keys.ACTION_UP));
  game.update(input(keys.ACTION_LASER, keys.ACTION_LASER));
  game.update(SPACE); // a rocket
  game.ship.damage(HULL_MAX);
  while (game.state.current !== STATE_OVER) game.update(NOTHING);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_TITLE);
  game.update(SPACE);
  game.update(SPACE); // the zone
  game.update(SPACE); // its screen

  const { ship, laser, stats, cargo } = game;
  assert.deepEqual([ship.active, ship.x, ship.y, ship.hull, ship.fuel],
    [true, 128, 80, HULL_MAX, FUEL_MAX]);
  assert.deepEqual([laser.on, laser.marked, cargo.digits(1), stats.u16(s.STATS_CREDITS)],
    [false, false, 0, 0]);
  assert.deepEqual(
    [game.asteroids, game.rockets, game.ore, game.explosions].map((p) => p.activeCount()),
    [2, 0, 0, 0], // the first wave
  );
});
