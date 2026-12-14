// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Ship } from '../../js/game/ship.js';
import { SHIP_X, SHIP_DX } from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = ['game/structs.asm', fileURLToPath(new URL('trivial.asm', import.meta.url))];

const add = (bytes) => {
  const ship = new Ship(bytes, 0);
  ship.set16(SHIP_X, ship.u16(SHIP_X) + ship.s16(SHIP_DX));
};

function adding(x, dx) {
  const ship = new Ship();
  ship.reset();
  ship.set16(SHIP_X, x);
  ship.set16(SHIP_DX, dx);
  return {
    name: `${x} + ${dx}`,
    records: { ship: ship.bytes },
    code: (at) => `
        ld ix, ${at.ship}
        call trivial_add`,
    js: (records) => add(records.ship),
  };
}

// Carries, both signs and both ways of wrapping.
const cases = [[0x1000, 0x0001], [0x10ff, 0x0001], [0x8000, -0x0180], [0xffff, 0x0002],
  [0x0000, -1]].map(([x, dx]) => adding(x, dx));

test('the Z80 leaves the same bytes as JavaScript', { skip }, async () => {
  await compareRecords(cases, { includes });
});

test('a difference is reported by name', { skip }, async () => {
  const wrong = { ...adding(1, 1), name: 'deliberately wrong', js: () => {} };
  await assert.rejects(compareRecords([wrong], { includes }), /deliberately wrong/);
});
