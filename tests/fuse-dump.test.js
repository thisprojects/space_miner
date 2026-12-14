import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  batches, loaderSource, readResults, screenPosition, CAPACITY,
} from '../tools/fuse/dump.js';

const ofLength = (length) => ({ code: '', result: [0x4000, length] });

test('screen positions follow the Spectrum layout', () => {
  assert.deepEqual(screenPosition(0), { x: 0, y: 0 });
  assert.deepEqual(screenPosition(31), { x: 248, y: 0 });
  assert.deepEqual(screenPosition(32), { x: 0, y: 8 });
  assert.deepEqual(screenPosition(256), { x: 0, y: 1 });
  assert.deepEqual(screenPosition(2048), { x: 0, y: 64 });
  assert.deepEqual(screenPosition(6143), { x: 248, y: 191 });
});

test('cases are grouped to fit on one screen', () => {
  const sizes = (cases) => batches(cases).map((group) => group.length);
  assert.deepEqual(sizes([ofLength(5000), ofLength(1000), ofLength(1000)]), [2, 1]);
  assert.deepEqual(sizes([ofLength(CAPACITY)]), [1]);
  assert.throws(() => batches([ofLength(CAPACITY + 1)]), RangeError);
});

test('the loader runs each case and includes the files', () => {
  const source = loaderSource([ofLength(2), ofLength(3)], ['game/tables.asm']);
  assert.equal(source.match(/call h_clear/g).length, 3);
  assert.match(source, /INCLUDE "game\/tables.asm"/);
  assert.match(source, /ld bc, 5\n/);
});

test('results are read back only when complete and intact', () => {
  const screen = new Uint8Array(6144);
  screen.set([0x5a, 0x38, 0x04, 0x01, 0xff, 0x05]); // marker, sum 260, two bytes
  const ink = (x, y) => {
    for (let offset = 0; offset < 6; offset++) {
      const at = screenPosition(offset);
      if (at.y === y && x >= at.x && x < at.x + 8) return (screen[offset] & (0x80 >> (x - at.x))) !== 0;
    }
    return false;
  };
  assert.deepEqual(readResults(ink, [ofLength(2)]), [new Uint8Array([0xff, 0x05])]);
  screen[5] = 0x06; // wrong checksum
  assert.equal(readResults(ink, [ofLength(2)]), null);
  screen[0] = 0; // no marker
  assert.equal(readResults(ink, [ofLength(2)]), null);
});
