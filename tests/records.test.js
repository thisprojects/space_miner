import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, recordCase, split, expected } from '../tools/fuse/records.js';
import { batches, RECORDS, RECORDS_SIZE } from '../tools/fuse/dump.js';

const records = { ship: Uint8Array.of(1, 2, 3), out: new Uint8Array(2) };

test('records are laid end to end, and results are cut the same way', () => {
  assert.deepEqual(layout(records), { at: { ship: RECORDS, out: RECORDS + 3 }, size: 5 });
  assert.deepEqual(split(records, Uint8Array.of(9, 8, 7, 6, 5)),
    { ship: Uint8Array.of(9, 8, 7), out: Uint8Array.of(6, 5) });
  assert.throws(() => layout({ big: new Uint8Array(RECORDS_SIZE + 1) }), RangeError);
});

test('a case carries its records and asks for them back', () => {
  const testCase = recordCase({ records, code: (at) => `        ld ix, ${at.out}` });
  assert.match(testCase.code, /DEFB 1, 2, 3\n {8}DEFB 0, 0\n/);
  assert.match(testCase.code, new RegExp(`ld ix, ${RECORDS + 3}$`));
  assert.deepEqual([testCase.result, testCase.data], [[RECORDS, 5], 5]);
});

test('JavaScript works on a copy', () => {
  const after = expected(records, (copy) => { copy.ship[0] = 100; });
  assert.deepEqual([after.ship[0], records.ship[0]], [100, 1]);
});

test('cases with much data are spread over several programs', () => {
  const testCase = { result: [RECORDS, 1000], data: 1000 };
  assert.deepEqual(batches([testCase, testCase, testCase]).map((group) => group.length), [2, 1]);
});
