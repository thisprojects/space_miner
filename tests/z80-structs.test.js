import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as structs from '../js/game/structs.js';

// `NAME EQU value` lines, where a value is a number or an earlier name.
function equates(path) {
  const values = {};
  for (const line of readFileSync(new URL(path, import.meta.url), 'utf8').split('\n')) {
    const code = line.split(';')[0].trim();
    if (!code) continue;
    const match = code.match(/^(\w+)\s+EQU\s+(\w+)$/);
    assert.ok(match, `not an equate: ${line}`);
    const [, name, value] = match;
    assert.ok(!(name in values), `${name} is defined twice`);
    values[name] = value in values ? values[value] : Number(value);
  }
  return values;
}

test('every offset and flag is the same in Z80 as in JavaScript', () => {
  const javascript = Object.fromEntries(
    Object.entries(structs).filter(([, value]) => typeof value === 'number'),
  );
  assert.deepEqual(equates('../z80/game/structs.asm'), javascript);
});
