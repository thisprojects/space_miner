import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Struct } from '../js/game/structs.js';

const record = () => new Struct(new Uint8Array(12), 4);

test('8-bit values wrap', () => {
  const r = record();
  r.set8(0, 256 + 7);
  assert.equal(r.u8(0), 7);
  r.set8(0, -1);
  assert.equal(r.u8(0), 255);
});

test('16-bit values are little-endian and wrap', () => {
  const r = record();
  r.set16(1, 0x1234);
  assert.equal(r.u8(1), 0x34);
  assert.equal(r.u8(2), 0x12);
  r.set16(1, 0x10000 + 5);
  assert.equal(r.u16(1), 5);
});

test('signed reads', () => {
  const r = record();
  r.set8(0, -128);
  assert.equal(r.s8(0), -128);
  r.set8(0, 127);
  assert.equal(r.s8(0), 127);
  r.set16(1, -2);
  assert.equal(r.s16(1), -2);
  assert.equal(r.u16(1), 0xfffe);
});

test('offsets are relative to the base', () => {
  const r = record();
  r.set16(2, 0xabcd);
  assert.deepEqual([...r.bytes.slice(6, 8)], [0xcd, 0xab]);
});
