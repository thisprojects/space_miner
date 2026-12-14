import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  startLevel, deliver, levelComplete, nextLevel, waveSize, speedSteps,
} from '../js/game/level.js';
import { Stats } from '../js/game/stats.js';
import { Random } from '../js/game/random.js';
import * as s from '../js/game/structs.js';
import {
  ORE_REQUIRED_MIN, ORE_REQUIRED_SPREAD, DIFFICULTY_MAX,
} from '../js/game/constants.js';

function setUp(seed = 1) {
  const stats = new Stats();
  stats.reset();
  const random = new Random();
  random.seed(seed);
  startLevel(stats, random);
  return { stats, random };
}
const number = (digits) => Number(digits.toString(16));
const required = (stats) => [0, 1, 2, 3].map((t) => number(stats.u16(s.STATS_REQUIRED + t * 2)));

test('each level asks for more, within its range, and stops growing', () => {
  const { stats, random } = setUp();
  for (let level = 1; level <= 120; level++) {
    const least = ORE_REQUIRED_MIN + Math.min(level - 1, DIFFICULTY_MAX);
    for (const amount of required(stats)) {
      assert.ok(amount >= least && amount <= least + ORE_REQUIRED_SPREAD, `${level}: ${amount}`);
    }
    assert.equal(number(stats.u8(s.STATS_LEVEL)), Math.min(level, 99));
    nextLevel(stats, random);
  }
});

test('the whole range turns up, and the types differ', () => {
  const amounts = new Set();
  let uneven = false;
  for (let seed = 1; seed < 50; seed++) {
    const list = required(setUp(seed).stats);
    list.forEach((amount) => amounts.add(amount));
    uneven ||= new Set(list).size > 1;
  }
  assert.deepEqual([...amounts].sort(), [2, 3, 4, 5]);
  assert.ok(uneven);
});

test('the same seed gives the same requirements', () => {
  assert.deepEqual(required(setUp(77).stats), required(setUp(77).stats));
  assert.notDeepEqual(required(setUp(77).stats), required(setUp(78).stats));
});

test('a level is complete only when every type has been delivered', () => {
  const { stats } = setUp();
  const amounts = required(stats);
  for (let type = 0; type < 4; type++) {
    for (let i = 0; i < amounts[type]; i++) {
      assert.equal(levelComplete(stats), false);
      deliver(stats, type);
    }
  }
  assert.equal(levelComplete(stats), true);
  deliver(stats, 0); // more than asked for does no harm
  assert.equal(levelComplete(stats), true);
});

test('the next level clears what was delivered', () => {
  const { stats, random } = setUp();
  deliver(stats, 2);
  nextLevel(stats, random);
  assert.equal(stats.u16(s.STATS_DELIVERED + 4), 0);
});

test('waves and speed rise with the level, to their limits', () => {
  const { stats, random } = setUp();
  const sizes = [];
  const speeds = [];
  for (let level = 1; level <= 20; level++) {
    sizes.push(waveSize(stats));
    speeds.push(speedSteps(stats));
    nextLevel(stats, random);
  }
  assert.deepEqual(sizes.slice(0, 5), [2, 2, 3, 3, 3]);
  assert.equal(Math.max(...sizes), 3);
  assert.deepEqual([speeds[0], speeds[3], speeds[4], speeds[8], speeds[12], speeds[19]],
    [0, 0, 1, 2, 3, 3]);
});
