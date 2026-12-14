import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TABLES, OUTPUTS, toJavaScript, toZ80 } from '../tools/tables.js';
import { SIN_TABLE } from '../js/game/tables.js';

const read = (path) => readFileSync(new URL(path, new URL('../tools/', import.meta.url)), 'utf8');

test('committed files match the generator', () => {
  for (const { path, render } of OUTPUTS) {
    assert.equal(read(path), render(TABLES), `${path}: run node tools/tables.js`);
  }
});

test('JavaScript and Z80 hold the same values', () => {
  const z80 = read('../z80/game/tables.asm')
    .split('\n')
    .filter((line) => line.trim().startsWith('DEFB'))
    .flatMap((line) => line.trim().slice(4).split(',').map(Number));
  assert.deepEqual(z80, [...SIN_TABLE]);
});

test('sine table has the expected symmetry', () => {
  assert.equal(SIN_TABLE.length, 32);
  assert.deepEqual([SIN_TABLE[0], SIN_TABLE[8], SIN_TABLE[16], SIN_TABLE[24]], [0, 127, 0, -127]);
  for (let angle = 0; angle < 16; angle++) {
    assert.equal(SIN_TABLE[angle + 16] + SIN_TABLE[angle], 0);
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
