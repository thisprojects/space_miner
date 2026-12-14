import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as input from '../js/game/input.js';

test('the action bits and input offsets are the same in Z80 as in JavaScript', () => {
  const asm = readFileSync(new URL('../z80/game/input.asm', import.meta.url), 'utf8');
  const equs = Object.fromEntries(
    [...asm.matchAll(/^(\w+)\s+EQU\s+(\w+)/gm)].map(([, name, value]) => [name, Number(value)]),
  );
  assert.deepEqual(equs, Object.fromEntries(
    Object.entries(input).filter(([, value]) => typeof value === 'number'),
  ));
});
