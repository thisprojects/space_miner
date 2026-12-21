import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, recordCase, split, expected, segments } from '../tools/fuse/records.js';
import {
  batches, loaderSource, RECORDS, RECORDS_SIZE, LOW_RECORDS, LOW_RECORDS_SIZE,
} from '../tools/fuse/dump.js';

const records = { ship: Uint8Array.of(1, 2, 3), out: new Uint8Array(2) };

test('records are laid end to end, and results are cut the same way', () => {
  assert.deepEqual(layout(records), { at: { ship: RECORDS, out: RECORDS + 3 }, size: 5 });
  assert.deepEqual(split(records, Uint8Array.of(9, 8, 7, 6, 5)),
    { ship: Uint8Array.of(9, 8, 7), out: Uint8Array.of(6, 5) });
  assert.throws(() => layout({ big: new Uint8Array(RECORDS_SIZE + 1) }), RangeError);
});

test('a case carries its records and asks for them back', () => {
  const testCase = recordCase({ records, code: (at) => `        ld ix, ${at.out}` });
  assert.match(testCase.code, /DEFB 1, 2, 3, 0, 0\n/);
  assert.match(testCase.code, new RegExp(`ld ix, ${RECORDS + 3}$`));
  assert.deepEqual([testCase.result, testCase.data], [[RECORDS, 5], 5 + 16]); // 16 for the one piece's loading code
});

test('a long run of zeros is filled by the program and not carried in it', () => {
  const big = { ship: Uint8Array.of(1, 2, 3), out: new Uint8Array(1000), tail: Uint8Array.of(9) };
  const testCase = recordCase({ records: big, code: () => '        nop' });
  assert.deepEqual(segments(big).map((piece) => piece.zeros ?? piece.bytes.length), [3, 1000, 1]);
  assert.deepEqual([testCase.result[1], testCase.data], [1004, 4 + 16 * 3]);
  assert.match(testCase.code, new RegExp(`ld bc, 999\\n {8}ldir`));
  assert.ok(!testCase.code.includes('DEFB 0, 0, 0, 0, 0, 0, 0, 0'));
  assert.deepEqual(segments({ short: new Uint8Array(23) }).map((piece) => piece.bytes?.length), [23], 'a short run is carried');
});

test('a case with a lot of code fits fewer to a program than its data says', () => {
  const code = `${'        ld a, 1\n'.repeat(400)}`;
  const heavy = { result: [RECORDS, 10], data: 100, code };
  assert.ok(batches([heavy, heavy, heavy]).length > 1);
  const light = { result: [RECORDS, 10], data: 100, code: '        nop' };
  assert.equal(batches([light, light, light]).length, 1);
});

test('JavaScript works on a copy', () => {
  const after = expected(records, (copy) => { copy.ship[0] = 100; });
  assert.deepEqual([after.ship[0], records.ship[0]], [100, 1]);
});

test('cases with much data are spread over several programs', () => {
  const testCase = { result: [RECORDS, 1000], data: 1000 };
  assert.deepEqual(batches([testCase, testCase, testCase]).map((group) => group.length), [2, 1]);
});

test('with banks, records go below the paged area, and a program with banks refuses records above it', () => {
  const records = { ship: Uint8Array.of(1, 2, 3) };
  const code = () => '        nop';
  const low = recordCase({ records, code }, { banks: true });
  assert.deepEqual(layout(records, { banks: true }).at, { ship: LOW_RECORDS });
  assert.ok(LOW_RECORDS + LOW_RECORDS_SIZE <= 0x6000, 'below the slow block');
  assert.deepEqual(low.result, [LOW_RECORDS, 3]);
  assert.match(loaderSource([low], [], { banks: true }), new RegExp(`RECORDS_AT\\s+EQU ${LOW_RECORDS}\\b`));
  assert.throws(() => loaderSource([recordCase({ records, code })], [], { banks: true }), /bank 7/);
  assert.throws(() => layout({ big: new Uint8Array(LOW_RECORDS_SIZE + 1) }, { banks: true }), RangeError);
});
