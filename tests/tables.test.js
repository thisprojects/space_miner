import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TABLES, OUTPUTS, toJavaScript, toZ80 } from '../tools/tables.js';
import { SIN_TABLE, SHIP_SHAPE, SHIP_SHAPE_VERTICES } from '../js/game/tables.js';

const read = (path) => readFileSync(new URL(path, new URL('../tools/', import.meta.url)), 'utf8');

test('committed files match the generator', () => {
  for (const { path, render } of OUTPUTS) {
    assert.equal(read(path), render(TABLES), `${path}: run node tools/tables.js`);
  }
});

test('JavaScript and Z80 hold the same values', () => {
  const z80 = ['../z80/game/tables.asm', '../z80/game/build-tables.asm', '../z80/game/turret-tables.asm', '../z80/game/ship-tables.asm', '../z80/game/picture-tables.asm'].map(read).join('\n')
    .split('\n')
    .filter((line) => line.trim().startsWith('DEFB'))
    .flatMap((line) => line.trim().slice(4).split(',').map(Number));
  const ported = TABLES.filter((table) => !table.jsOnly);
  const inOrder = [
    ...ported.filter((table) => !table.slow && !table.ship && !table.picture && !table.bank),
    ...ported.filter((table) => table.slow && !table.ship),
    ...ported.filter((table) => table.bank),
    ...ported.filter((table) => table.ship),
    ...ported.filter((table) => table.picture),
  ];
  assert.deepEqual(z80, inOrder.flatMap((table) => table.values));
  assert.deepEqual([...SIN_TABLE], TABLES[0].values);
});

test('sine table has the expected symmetry', () => {
  assert.equal(SIN_TABLE.length, 32);
  assert.deepEqual([SIN_TABLE[0], SIN_TABLE[8], SIN_TABLE[16], SIN_TABLE[24]], [0, 127, 0, -127]);
  for (let angle = 0; angle < 16; angle++) {
    assert.equal(SIN_TABLE[angle + 16] + SIN_TABLE[angle], 0);
  }
});

test('ship outlines are closed and turn in quarter steps', () => {
  const vertices = SHIP_SHAPE_VERTICES;
  assert.equal(vertices, 9);
  assert.equal(SHIP_SHAPE.length, 32 * vertices * 2);
  const point = (angle, i) => {
    const at = (angle * vertices + i) * 2;
    return [SHIP_SHAPE[at], SHIP_SHAPE[at + 1]];
  };
  for (let angle = 0; angle < 32; angle++) {
    assert.deepEqual(point(angle, 0), point(angle, vertices - 1));
    for (let i = 0; i < vertices; i++) {
      const [x, y] = point(angle, i);
      assert.deepEqual(point((angle + 8) & 31, i), [0 - y, x]);
    }
  }
});

test('generation is repeatable', () => {
  assert.equal(toJavaScript(TABLES), toJavaScript(TABLES));
  assert.equal(toZ80(TABLES), toZ80(TABLES));
});

test('values outside a signed byte are rejected', () => {
  const bad = [{ name: 'BAD', comment: 'too big', values: [128] }];
  assert.throws(() => toJavaScript(bad), RangeError);
});
