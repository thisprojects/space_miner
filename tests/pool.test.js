import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from '../js/game/pool.js';
import { Struct } from '../js/game/structs.js';

test('a new pool is empty', () => {
  assert.equal(new Pool(Struct, 3, 4).activeCount(), 0);
});

test('a full pool refuses allocation', () => {
  const pool = new Pool(Struct, 2, 4);
  assert.ok(pool.allocate());
  assert.ok(pool.allocate());
  assert.equal(pool.allocate(), null);
  assert.equal(pool.activeCount(), 2);
});

test('a freed slot is reused and zeroed', () => {
  const pool = new Pool(Struct, 2, 4);
  const first = pool.allocate();
  pool.allocate();
  first.set8(3, 99);
  pool.free(first);
  assert.equal(pool.activeCount(), 1);
  const again = pool.allocate();
  assert.equal(again, first); // the same preallocated view
  assert.equal(again.u8(3), 0);
});

test('records do not overlap', () => {
  const pool = new Pool(Struct, 2, 4);
  const first = pool.allocate();
  const second = pool.allocate();
  first.set16(2, 0xffff);
  assert.equal(second.u16(2), 0);
});

test('clear frees every record', () => {
  const pool = new Pool(Struct, 2, 4);
  pool.allocate();
  pool.allocate();
  pool.clear();
  assert.equal(pool.activeCount(), 0);
});
