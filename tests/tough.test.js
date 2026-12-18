// Tough asteroids: only the plough breaks them, and the cycle that brings them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tough, updateTough, TOUGH_OFF, TOUGH_NEXT, TOUGH_OUT } from '../js/game/tough.js';
import { createAsteroids, spawnAsteroid, damageAsteroid } from '../js/game/asteroid.js';
import { spawnWave, updateWaves } from '../js/game/waves.js';
import { collideShip } from '../js/game/damage.js';
import { createRockets, blastRockets, updateRockets } from '../js/game/rocket.js';
import { createOre, Cargo } from '../js/game/ore.js';
import { Ship } from '../js/game/ship.js';
import { Fleet } from '../js/game/shiptype.js';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { State } from '../js/game/state.js';
import { Stats } from '../js/game/stats.js';
import { Screen, BLUE, BRIGHT } from '../js/platform/screen.js';
import { drawAsteroid } from '../js/platform/render.js';
import { Panel, FIELDS } from '../js/platform/panel.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';
import { TOUGH_AFTER, TOUGH_GAP, EFFECT_TABLE } from '../js/game/tables.js';
import { STATE_PLAYING } from '../js/game/state.js';
import * as s from '../js/game/structs.js';
import {
  UPDATE_HZ, WAVE_DELAY, HULL_MAX, COLLISION_DAMAGE, SHIP_TANK, SHIP_SCOUT, EFFECT_TOUGH, EFFECT_PLINK,
} from '../js/game/constants.js';

const GAMMA = 2;
const random = () => new Random();
const put = (asteroids, x, y, hard = true) => {
  const asteroid = spawnAsteroid(asteroids, random(), x, y);
  asteroid.set8(s.AST_ANGLE, 0);
  if (hard) asteroid.makeTough();
  return asteroid;
};
const toughCount = (asteroids) => asteroids.records.filter((a) => a.active && a.tough).length;
const activeCount = (asteroids) => asteroids.records.filter((a) => a.active).length;

test('only GAMMA has a time: 60 seconds for the first tough wave, 3 minutes between the rest', () => {
  assert.deepEqual(Array.from(TOUGH_AFTER), [0, 0, 60, 0, 0, 0]);
  assert.deepEqual(Array.from(TOUGH_GAP), [0, 0, 180, 0, 0, 0]);
});

test('the time arms after its seconds of play, once, and a zone without one never arms', () => {
  const tough = new Tough();
  let armedAt = -1;
  for (let update = 1; update <= 60 * UPDATE_HZ + 5; update++) {
    if (updateTough(tough, GAMMA)) armedAt = update;
  }
  assert.equal(armedAt, 60 * UPDATE_HZ);
  assert.equal(tough.state, TOUGH_NEXT);
  const quiet = new Tough();
  for (let update = 0; update < 100 * UPDATE_HZ; update++) assert.equal(updateTough(quiet, 0), false);
  assert.equal(quiet.state, TOUGH_OFF);
});

test('the warning lasts one update', () => {
  const tough = new Tough();
  for (let update = 0; update < 60 * UPDATE_HZ - 1; update++) updateTough(tough, GAMMA);
  assert.equal(tough.u8(s.TOUGH_ALERT), 0);
  updateTough(tough, GAMMA);
  assert.equal(tough.u8(s.TOUGH_ALERT), 1);
  updateTough(tough, GAMMA);
  assert.equal(tough.u8(s.TOUGH_ALERT), 0);
});

test('a rocket blast breaks nothing of a tough asteroid, and drops no ore', () => {
  const asteroids = createAsteroids();
  const rockets = createRockets();
  const ore = createOre();
  const tough = new Tough();
  const hard = put(asteroids, 100, 80);
  const soft = put(asteroids, 100, 130, false);
  for (const at of [[100, 80], [100, 130]]) rockets.allocate().aim(...at, ...at);
  updateRockets(rockets, createAsteroids(), createOre());
  blastRockets(rockets, asteroids, ore, random(), tough);
  assert.equal(hard.mask, 0x0f, 'whole');
  assert.ok(soft.mask !== 0x0f, 'a normal one breaks');
  assert.equal(tough.u8(s.TOUGH_PLINK), 1);
  assert.equal(ore.records.filter((o) => o.active).length, soft.mask === 0 ? 4 : 4 - soft.mask.toString(2).replace(/0/g, '').length);
});

test('damageAsteroid breaks a tough quarter only for the plough', () => {
  const asteroids = createAsteroids();
  const asteroid = put(asteroids, 100, 80);
  assert.equal(damageAsteroid(asteroids, asteroid, 0x0f), 0);
  assert.equal(asteroid.mask, 0x0f);
  assert.equal(damageAsteroid(asteroids, asteroid, 1, true), 1);
  assert.equal(asteroid.mask, 0x0e);
});

function tank(type = SHIP_TANK) {
  const fleet = new Fleet();
  fleet.reset();
  fleet.own(type);
  fleet.fly(type);
  const ship = new Ship();
  ship.reset();
  const cargo = new Cargo();
  cargo.add(2);
  return { fleet, ship, cargo, asteroids: createAsteroids(), ore: createOre() };
}

test('the plough breaks a tough quarter for nothing, and it always drops ore', () => {
  const t = tank();
  const asteroid = put(t.asteroids, 128, 63);
  let pieces = 0;
  for (let n = 0; n < 2; n++) { // the two front corners reach two quarters
    collideShip(t.ship, t.asteroids, t.cargo, t.fleet, t.ore, random());
    const now = t.ore.records.filter((o) => o.active).length;
    assert.equal(now - pieces, 1, `quarter ${n}`);
    pieces = now;
  }
  assert.ok(asteroid.mask !== 0x0f);
  assert.equal(t.ship.hull, HULL_MAX);
});

test('a body hitting a tough asteroid hurts as ever, and breaks nothing, in any ship', () => {
  for (const type of [SHIP_SCOUT, SHIP_TANK]) {
    const t = tank(type);
    const asteroid = put(t.asteroids, 128, 80); // on the ship's middle
    assert.equal(collideShip(t.ship, t.asteroids, t.cargo, t.fleet, t.ore, random()), true);
    assert.equal(t.ship.hull, HULL_MAX - COLLISION_DAMAGE);
    assert.equal(asteroid.mask, 0x0f);
    assert.equal(t.ore.records.filter((o) => o.active).length, 0);
  }
});

test('a Scout\'s nose cannot break a tough asteroid either', () => {
  const t = tank(SHIP_SCOUT);
  const asteroid = put(t.asteroids, 128, 63);
  collideShip(t.ship, t.asteroids, t.cargo, t.fleet, t.ore, random());
  assert.equal(asteroid.mask, 0x0f);
});

test('a separated piece of a tough asteroid is tough', () => {
  const asteroids = createAsteroids();
  const asteroid = put(asteroids, 100, 80);
  damageAsteroid(asteroids, asteroid, 1, true);
  damageAsteroid(asteroids, asteroid, 2, true); // leaves two apart quarters: it splits
  damageAsteroid(asteroids, asteroid, 4, true);
  assert.ok(activeCount(asteroids) >= 1);
  assert.equal(toughCount(asteroids), activeCount(asteroids));
});

test('a wave is tough when armed or out, normal when off, and sets out', () => {
  const stats = new Stats();
  stats.reset();
  const ship = new Ship();
  ship.reset();
  const off = new Tough();
  const normal = createAsteroids();
  spawnWave(normal, random(), ship, stats, off);
  assert.equal(toughCount(normal), 0);
  assert.equal(off.state, TOUGH_OFF);
  for (const start of [TOUGH_NEXT, TOUGH_OUT]) {
    const tough = new Tough();
    tough.set8(s.TOUGH_ARMED, start);
    const hard = createAsteroids();
    spawnWave(hard, random(), ship, stats, tough);
    assert.equal(toughCount(hard), activeCount(hard));
    assert.ok(activeCount(hard) > 0);
    assert.equal(tough.state, TOUGH_OUT);
  }
});

test('the cycle: normal ones stay until broken, then a tough wave, then normal waves and a new time', () => {
  const stats = new Stats();
  stats.reset();
  const ship = new Ship();
  ship.reset();
  const state = new State();
  const asteroids = createAsteroids();
  const tough = new Tough();
  const generator = random();
  put(asteroids, 40, 40, false); // a normal one, on the screen when it arms
  tough.set8(s.TOUGH_ARMED, TOUGH_NEXT);
  for (let n = 0; n < 3 * WAVE_DELAY; n++) updateWaves(state, asteroids, generator, ship, stats, tough);
  assert.deepEqual([activeCount(asteroids), toughCount(asteroids)], [1, 0], 'no wave while one is left');
  asteroids.clear();
  for (let n = 0; n < WAVE_DELAY; n++) updateWaves(state, asteroids, generator, ship, stats, tough);
  assert.ok(toughCount(asteroids) > 0 && toughCount(asteroids) === activeCount(asteroids), 'a tough wave');
  assert.equal(tough.state, TOUGH_OUT);
  tough.set8(s.TOUGH_SECONDS, 33);
  asteroids.clear(); // the tough wave is gone
  for (let n = 0; n < WAVE_DELAY; n++) updateWaves(state, asteroids, generator, ship, stats, tough);
  assert.ok(activeCount(asteroids) > 0 && toughCount(asteroids) === 0, 'normal again');
  assert.deepEqual([tough.state, tough.u8(s.TOUGH_SECONDS)], [TOUGH_OFF, 0], 'and the time starts over');
  assert.equal(tough.u8(s.TOUGH_LATER), 1, 'at the longer gap');
});

test('in play: GAMMA arms after its time, and a return keeps it armed; a new level starts normal', () => {
  const game = new Game(new Random());
  game.state.set8(s.STATE_CURRENT, STATE_PLAYING);
  game.buildings.set8(s.BUILD_ZONE, GAMMA);
  game.stats.set16(s.STATS_REQUIRED, 0x0005); // a level that is not complete
  for (let update = 0; update < 60 * UPDATE_HZ; update++) {
    game.ship.set16(s.SHIP_FUEL, 0xffff);
    game.play({ wasPressed: () => false, isHeld: () => false, held: 0, pressed: 0 }, false);
  }
  assert.equal(game.tough.state, TOUGH_NEXT);
  game.launch(); // back from the mothership: the sky is cleared and a wave comes
  assert.equal(game.tough.state, TOUGH_OUT);
  assert.equal(toughCount(game.asteroids), activeCount(game.asteroids));
  assert.ok(activeCount(game.asteroids) > 0);
  game.launch();
  assert.equal(game.tough.state, TOUGH_OUT, 'launching again meets a tough wave again');
  game.stats.set16(s.STATS_DELIVERED, 0x0005); // now the level is complete: the next starts normal
  game.launch();
  assert.equal(game.tough.state, TOUGH_OFF);
  assert.equal(toughCount(game.asteroids), 0);
});

test('the sounds: a warning when it arms and a plink for a blast over one', () => {
  const game = new Game(new Random());
  game.state.set8(s.STATE_CURRENT, STATE_PLAYING);
  game.stats.set8(s.STATS_FUEL, 80);
  const effects = new Effects();
  effects.reset();
  const listen = () => updateEvents(game.heard, effects, EFFECT_TABLE, game);
  const playing = () => [0, 1, 2].map((c) => effects.u8(s.SND_CHANNELS + c * s.CHAN_SIZE + s.CHAN_EFFECT) - 1);
  listen();
  effects.reset();
  game.tough.set8(s.TOUGH_ALERT, 1);
  listen();
  assert.ok(playing().includes(EFFECT_TOUGH));
  effects.reset();
  game.tough.set8(s.TOUGH_ALERT, 0);
  game.tough.set8(s.TOUGH_PLINK, 1);
  listen();
  assert.ok(playing().includes(EFFECT_PLINK));
});

test('a tough asteroid is drawn with bright blue lines, a normal one stays white', () => {
  for (const hard of [true, false]) {
    const screen = new Screen();
    const asteroids = createAsteroids();
    const asteroid = put(asteroids, 100, 80, hard);
    drawAsteroid(screen, asteroid);
    const cell = ((80 >> 3) << 5) | (100 >> 3);
    const ink = screen.drawing.attributes[cell];
    assert.equal(ink, hard ? (BLUE | BRIGHT) : 0o7 | 0, hard ? 'blue' : 'white');
  }
});

test('the panel says TOUGH when armed, and DOCK wins while docking', () => {
  const panel = new Panel();
  const screen = new Screen();
  const stats = new Stats();
  stats.reset();
  panel.reset(screen);
  const row = FIELDS.find((f) => f.column === 16).row;
  const shows = (word) => [...word].every((ch, i) => {
    for (let line = 0; line < 8; line++) {
      const want = FONT[(ch.charCodeAt(0) - FONT_FIRST) * 8 + line];
      if (screen.drawing.bitmap[(row * 8 + line) * 32 + 16 + i] !== want) return false;
    }
    return true;
  });
  const cargo = new Cargo();
  assert.ok(panel.update(screen, stats, cargo, 0, true) >= 1);
  assert.ok(shows('TOUGH '));
  assert.equal(panel.update(screen, stats, cargo, 0, true), 0, 'drawn once');
  stats.set8(s.STATS_COUNTDOWN, 4);
  panel.update(screen, stats, cargo, 0, true);
  assert.ok(shows('DOCK 4'));
  stats.set8(s.STATS_COUNTDOWN, 0);
  panel.update(screen, stats, cargo, 0, false);
  assert.ok(shows('      '));
});

test('after the first tough wave, the next one takes 3 minutes of play, not 60 seconds', () => {
  const tough = new Tough();
  tough.restart(); // a tough wave has just been cleared
  let armedAt = -1;
  for (let update = 1; update <= 190 * UPDATE_HZ; update++) {
    if (updateTough(tough, GAMMA)) armedAt = update;
  }
  assert.equal(armedAt, 180 * UPDATE_HZ);
  const fresh = new Tough(); // a new level starts at the short wait again
  fresh.restart();
  fresh.reset();
  for (let update = 1; update < 60 * UPDATE_HZ; update++) updateTough(fresh, GAMMA);
  assert.equal(updateTough(fresh, GAMMA), true);
});
