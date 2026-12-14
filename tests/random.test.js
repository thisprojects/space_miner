import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Random, RND_STATE } from '../js/game/random.js';
import { seedFromQuery } from '../js/platform/seed.js';

const take = (seed, count) => {
  const random = new Random();
  random.seed(seed);
  return Array.from({ length: count }, () => random.next16());
};

// Fixed values, for the Z80 version to match.
test('known sequences', () => {
  assert.deepEqual(take(1, 6), [0x8181, 0x6021, 0xe999, 0x2e0b, 0xb59e, 0xd9a3]);
  assert.deepEqual(take(0xace1, 6), [0xd30f, 0xf1a5, 0x1734, 0xff72, 0x1751, 0x318e]);
});

test('the same seed gives the same sequence', () => {
  assert.deepEqual(take(1234, 100), take(1234, 100));
});

test('a zero seed is replaced', () => {
  assert.deepEqual(take(0, 3), take(1, 3));
  assert.deepEqual(take(0x10000, 3), take(1, 3));
});

test('every non-zero value appears once before repeating', () => {
  const seen = new Set(take(1, 65535));
  assert.equal(seen.size, 65535);
  assert.equal(seen.has(0), false);
});

test('state is two bytes, low byte first', () => {
  const random = new Random();
  const value = random.next16();
  assert.equal(random.bytes.length, 2);
  assert.equal(random.u16(RND_STATE), value);
});

test('seed from the page address', () => {
  assert.equal(seedFromQuery('?seed=1234', 7), 1234);
  assert.equal(seedFromQuery('?seed=65535', 7), 65535);
  for (const bad of ['', '?seed=', '?seed=65536', '?seed=-1', '?seed=0x10', '?seed=abc']) {
    assert.equal(seedFromQuery(bad, 7), 7, bad);
  }
});
