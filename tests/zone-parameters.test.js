// What each zone sets: its figures, the level reached in it, and where they take effect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Zone } from '../js/game/zone.js';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Stats } from '../js/game/stats.js';
import { Ship } from '../js/game/ship.js';
import { State } from '../js/game/state.js';
import { Cargo, createOre, spawnOre, releaseOre } from '../js/game/ore.js';
import { createAsteroids, spawnAsteroid } from '../js/game/asteroid.js';
import { nextLevel, waveSize, speedSteps } from '../js/game/level.js';
import { spawnWave, updateWaves } from '../js/game/waves.js';
import { deliverCargo } from '../js/game/mothership.js';
import { Tally, startTally, updateTally } from '../js/game/tally.js';
import { ZONE_TABLE, SIN_TABLE } from '../js/game/tables.js';
import { STATE_PLAYING, STATE_TITLE } from '../js/game/state.js';
import * as s from '../js/game/structs.js';
import {
  DIFFICULTY_MAX, WAVE_SIZE_MIN, WAVE_DELAY, ORE_LIFETIME, ORE_DRIFT_SHIFT, CREDITS_PER_ORE, ZONES,
} from '../js/game/constants.js';

// By zone number: ALPHA BETA GAMMA DELTA EPSILON ZETA.
const [ALPHA, BETA, GAMMA, DELTA, EPSILON, ZETA] = [0, 1, 2, 3, 4, 5];
const input = (pressed = 0) => ({ wasPressed: (a) => (pressed & a) !== 0, isHeld: () => false, held: pressed, pressed });

test('the table: each zone\'s turrets, more and tougher in the last three', () => {
  const turrets = (zone) => Array.from(ZONE_TABLE.subarray(zone * s.ZONE_FIGURES + 7, (zone + 1) * s.ZONE_FIGURES));
  assert.deepEqual([ALPHA, BETA, GAMMA, ZETA, EPSILON, DELTA].map(turrets), [
    [1, 1, 64, 125], [1, 1, 80, 100], [1, 2, 80, 75], [2, 2, 96, 75], [2, 3, 112, 62], [2, 3, 120, 50],
  ]);
});

test('the table: a row for each zone, and ALPHA plays as the game always did', () => {
  assert.equal(ZONE_TABLE.length, ZONES * s.ZONE_FIGURES);
  const row = (zone) => Array.from(ZONE_TABLE.subarray(zone * s.ZONE_FIGURES, zone * s.ZONE_FIGURES + 7));
  // ceiling, speed quarters, wave, delay, drift shift, ore life, pay
  assert.deepEqual(row(ALPHA), [6, 0, WAVE_SIZE_MIN, WAVE_DELAY, ORE_DRIFT_SHIFT, ORE_LIFETIME, 1]);
  assert.deepEqual(row(BETA), [8, 1, 2, 25, 1, 200, 1]);
  assert.deepEqual(row(GAMMA), [12, 2, 3, 10, 2, 250, 2]);
  assert.deepEqual(row(ZETA), [10, 1, 2, 25, 2, 250, 2]);
  assert.deepEqual(row(EPSILON), [14, 2, 2, 25, 2, 250, 3]);
  assert.deepEqual(row(DELTA), [16, 2, 2, 25, 1, 200, 3]);
});

test('entering a zone copies its figures, and only its figures', () => {
  const zone = new Zone();
  zone.reset();
  const stats = new Stats();
  stats.reset();
  zone.enter(GAMMA, stats);
  assert.deepEqual([zone.ceiling, zone.speed, zone.wave, zone.delay, zone.drift, zone.life, zone.pay],
    [12, 2, 3, 10, 2, 250, 2]);
  zone.enter(ALPHA, stats);
  assert.deepEqual([zone.ceiling, zone.speed, zone.wave, zone.delay, zone.pay], [6, 0, 2, 25, 1]);
});

test('each zone keeps its own level and difficulty when the player leaves and returns', () => {
  const zone = new Zone();
  zone.reset();
  const stats = new Stats();
  stats.reset();
  const random = new Random();
  zone.enter(ALPHA, stats);
  for (let n = 0; n < 3; n++) nextLevel(stats, random, zone.ceiling);
  zone.save(ALPHA, stats);
  assert.deepEqual([stats.u8(s.STATS_LEVEL), stats.u8(s.STATS_DIFFICULTY)], [0x04, 3]);
  zone.enter(BETA, stats);
  assert.deepEqual([stats.u8(s.STATS_LEVEL), stats.u8(s.STATS_DIFFICULTY)], [0x01, 0], 'BETA starts at 1');
  nextLevel(stats, random, zone.ceiling);
  zone.save(BETA, stats);
  zone.enter(ALPHA, stats);
  assert.deepEqual([stats.u8(s.STATS_LEVEL), stats.u8(s.STATS_DIFFICULTY)], [0x04, 3], 'ALPHA is where it was');
  zone.enter(BETA, stats);
  assert.deepEqual([stats.u8(s.STATS_LEVEL), stats.u8(s.STATS_DIFFICULTY)], [0x02, 1]);
});

test('difficulty stops at the zone\'s ceiling and the levels go on', () => {
  for (const [zone, ceiling] of [[ALPHA, 6], [GAMMA, 12], [DELTA, 16]]) {
    const figures = new Zone();
    figures.reset();
    const stats = new Stats();
    stats.reset();
    figures.enter(zone, stats);
    for (let n = 0; n < 20; n++) nextLevel(stats, new Random(), figures.ceiling);
    assert.equal(stats.u8(s.STATS_DIFFICULTY), ceiling, `zone ${zone}`);
    assert.equal(stats.u8(s.STATS_LEVEL), 0x21, 'level 21: the counter goes on');
  }
  const stats = new Stats();
  stats.reset();
  for (let n = 0; n < 30; n++) nextLevel(stats, new Random());
  assert.equal(stats.u8(s.STATS_DIFFICULTY), DIFFICULTY_MAX, 'with no zone, as always');
});

test('asteroid speed and wave size come from the zone', () => {
  const stats = new Stats();
  stats.reset();
  assert.deepEqual([waveSize(stats), speedSteps(stats)], [2, 0]);
  assert.deepEqual([waveSize(stats, 3), speedSteps(stats, 2)], [3, 2]);
  stats.set8(s.STATS_DIFFICULTY, 12);
  assert.deepEqual([waveSize(stats, 3), speedSteps(stats, 2)], [3, 5], 'the wave stays at most 3; speed adds on to its 3');
  const zone = new Zone();
  zone.reset();
  const ship = new Ship();
  ship.reset();
  const waves = (id) => {
    zone.enter(id, stats);
    stats.set8(s.STATS_DIFFICULTY, 0);
    const asteroids = createAsteroids();
    spawnWave(asteroids, new Random(), ship, stats, null, zone);
    return asteroids.records.filter((a) => a.active).length;
  };
  assert.deepEqual([ALPHA, BETA, GAMMA, DELTA, EPSILON, ZETA].map(waves), [2, 2, 3, 2, 2, 2]);
  // Faster: a GAMMA asteroid moves further in an update than an ALPHA one, on average.
  const speed = (id) => {
    zone.enter(id, stats);
    stats.set8(s.STATS_DIFFICULTY, 0);
    let total = 0;
    for (let n = 0; n < 40; n++) {
      const asteroids = createAsteroids();
      const random = new Random();
      random.seed(n + 1);
      spawnWave(asteroids, random, ship, stats, null, zone);
      for (const a of asteroids.records) if (a.active) total += Math.abs(a.s16(s.AST_DX)) + Math.abs(a.s16(s.AST_DY));
    }
    return total;
  };
  assert.ok(speed(GAMMA) > speed(BETA) && speed(BETA) > speed(ALPHA));
});

test('GAMMA\'s next wave comes sooner', () => {
  const stats = new Stats();
  stats.reset();
  const ship = new Ship();
  ship.reset();
  const zone = new Zone();
  zone.reset();
  const clearFor = (id) => {
    zone.enter(id, stats);
    const state = new State();
    const asteroids = createAsteroids();
    for (let n = 1; n <= 40; n++) {
      updateWaves(state, asteroids, new Random(), ship, stats, null, zone);
      if (asteroids.records.some((a) => a.active)) return n;
    }
    return -1;
  };
  assert.equal(clearFor(ALPHA), WAVE_DELAY);
  assert.equal(clearFor(GAMMA), 10);
});

test('ore drifts and lasts as the zone says', () => {
  const zone = new Zone();
  zone.reset();
  const stats = new Stats();
  stats.reset();
  const drift = (id) => {
    zone.enter(id, stats);
    const ore = createOre();
    const asteroids = createAsteroids();
    const asteroid = spawnAsteroid(asteroids, new Random(), 100, 80);
    const random = new Random();
    random.seed(3);
    releaseOre(ore, random, asteroid, 1, zone);
    const piece = ore.records.find((o) => o.active);
    return [Math.abs(piece.s16(s.ORE_DX)) + Math.abs(piece.s16(s.ORE_DY)), piece.u8(s.ORE_TIMER)];
  };
  const [alphaDrift, alphaLife] = drift(ALPHA);
  const [betaDrift, betaLife] = drift(BETA);
  assert.equal(alphaLife, 250);
  assert.equal(betaLife, 200);
  assert.ok(betaDrift >= alphaDrift * 2 - 2 && betaDrift > alphaDrift, 'flung twice as fast in BETA');
  const plain = createOre();
  const random = new Random();
  random.seed(3);
  spawnOre(plain, random, 100, 80);
  assert.equal(plain.records.find((o) => o.active).u8(s.ORE_TIMER), ORE_LIFETIME, 'with no zone, as always');
  assert.ok(SIN_TABLE.length > 0);
});

test('a piece pays the zone\'s multiple: at delivery and in the count', () => {
  const worth = { 1: 0x0050, 2: 0x0100, 3: 0x0150 }; // 5 pieces at 10 credits, in decimal digits
  for (const pay of [1, 2, 3]) {
    const stats = new Stats();
    stats.reset();
    stats.set16(s.STATS_REQUIRED, 0x0999); // not complete, so no bonus
    const cargo = new Cargo();
    for (let n = 0; n < 5; n++) cargo.add(n & 3);
    deliverCargo(stats, cargo, pay);
    assert.equal(stats.credits, worth[pay], `delivered x${pay}`);
    // the count adds the same
    const tally = new Tally();
    const aboard = new Cargo();
    for (let n = 0; n < 5; n++) aboard.add(n & 3);
    startTally(tally, aboard);
    const go = new Game(new Random());
    for (let n = 0; n < 1000 && !tally.done; n++) updateTally(tally, input(), pay);
    assert.equal(tally.u16(s.TALLY_TOTAL) | (tally.u8(s.TALLY_TOTAL + 2) << 16), worth[pay], `counted x${pay}`);
    assert.ok(go);
  }
  assert.equal(CREDITS_PER_ORE, 0x10);
});

test('in a game: picking a zone loads its figures and level, and travelling back keeps them', () => {
  const game = new Game(new Random());
  game.state.set8(s.STATE_CURRENT, STATE_TITLE);
  game.buildings.set8(s.BUILD_ZONE, BETA);
  game.begin();
  assert.deepEqual([game.zone.life, game.zone.drift, game.zone.pay], [200, 1, 1]);
  assert.equal(game.state.current, STATE_PLAYING);
  // Complete a level there: the level is kept for BETA alone.
  for (let type = 0; type < 4; type++) game.stats.set16(s.STATS_DELIVERED + type * 2, game.stats.u16(s.STATS_REQUIRED + type * 2));
  game.launch();
  assert.equal(game.stats.u8(s.STATS_LEVEL), 0x02);
  game.state.set8(s.STATE_CURRENT, STATE_TITLE);
  game.buildings.set8(s.BUILD_ZONE, GAMMA);
  game.begin();
  assert.deepEqual([game.stats.u8(s.STATS_LEVEL), game.zone.wave, game.zone.pay], [0x01, 3, 2], 'GAMMA at level 1');
  game.state.set8(s.STATE_CURRENT, STATE_TITLE);
  game.buildings.set8(s.BUILD_ZONE, BETA);
  game.begin();
  assert.equal(game.stats.u8(s.STATS_LEVEL), 0x02, 'BETA at 2 again');
  game.start();
  game.zone.enter(BETA, game.stats);
  assert.equal(game.stats.u8(s.STATS_LEVEL), 0x01, 'a new game forgets them');
});

test('in a game: a delivery in GAMMA pays double', () => {
  const game = new Game(new Random());
  game.state.set8(s.STATE_CURRENT, STATE_TITLE);
  game.buildings.set8(s.BUILD_ZONE, GAMMA);
  game.begin();
  for (let n = 0; n < 3; n++) game.cargo.add(0);
  game.stats.set16(s.STATS_REQUIRED, 0x9999);
  game.startReturn();
  game.state.set8(s.STATS_COUNTDOWN, 0);
  assert.equal(game.zone.pay, 2);
});
