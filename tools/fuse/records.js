// Compares Z80 routines with their JavaScript originals: the same records go to both, and
// the bytes left behind must be the same.
import assert from 'node:assert/strict';
import { runZ80 } from './harness.js';
import {
  RECORDS, RECORDS_SIZE, LOW_RECORDS, LOW_RECORDS_SIZE,
} from './dump.js';

// Each record's address when they are laid end to end from RECORDS.
// With `banks`, from LOW_RECORDS instead, where code in a bank can see them.
export function layout(records, { banks = false } = {}) {
  const base = banks ? LOW_RECORDS : RECORDS;
  const at = {};
  let size = 0;
  for (const [name, bytes] of Object.entries(records)) {
    at[name] = base + size;
    size += bytes.length;
  }
  if (size > (banks ? LOW_RECORDS_SIZE : RECORDS_SIZE)) throw new RangeError(`${size} bytes of records do not fit`);
  return { at, size };
}

function defb(bytes) {
  const lines = [];
  for (let i = 0; i < bytes.length; i += 16) {
    lines.push(`        DEFB ${Array.from(bytes.subarray(i, i + 16)).join(', ')}`);
  }
  return lines.join('\n');
}

const ZERO_RUN = 24; // a run of zeros this long is filled by the program, not carried in it

// The records as pieces, in order: { at, bytes } to copy from the program, or { at, zeros } to fill. Long runs of zeros (an
// output area, an empty pool) are most of what some cases carry, and cost the program room for nothing.
export function segments(records, base = RECORDS) {
  const all = Uint8Array.from(Object.values(records).flatMap((bytes) => [...bytes]));
  const pieces = [];
  let start = 0;
  let i = 0;
  while (i < all.length) {
    if (all[i] !== 0) { i++; continue; }
    let end = i;
    while (end < all.length && all[end] === 0) end++;
    if (end - i >= ZERO_RUN) {
      if (i > start) pieces.push({ at: base + start, bytes: all.subarray(start, i) });
      pieces.push({ at: base + i, zeros: end - i });
      start = end;
    }
    i = end;
  }
  if (start < all.length) pieces.push({ at: base + start, bytes: all.subarray(start) });
  return pieces;
}

// A harness case which loads the records and then runs `code(at)`.
export function recordCase({ records, code }, { banks = false } = {}) {
  const base = banks ? LOW_RECORDS : RECORDS;
  const { at, size } = layout(records, { banks });
  const pieces = segments(records, base);
  const carried = pieces.reduce((sum, piece) => sum + (piece.bytes?.length ?? 0), 0);
  const loads = pieces.map((piece) => (piece.bytes
    ? `        ld de, ${piece.at}
        ld bc, ${piece.bytes.length}
        ldir`
    : `        push hl
        ld hl, ${piece.at}
        ld (hl), 0
        ld de, ${piece.at + 1}
        ld bc, ${piece.zeros - 1}
        ldir
        pop hl`)).join('\n');
  const data = pieces.filter((piece) => piece.bytes).map((piece) => defb(piece.bytes)).join('\n');
  return {
    code: `
        LOCAL data, over
        ld hl, data
${loads}
        jp over
data:
${data}
over:
${code(at)}`,
    result: [base, size],
    hidden: !banks, // bank 7: not for code in a bank
    data: carried + 16 * pieces.length,
  };
}

// Cuts a case's result back into records of the same names and lengths.
export function split(records, result) {
  let offset = 0;
  return Object.fromEntries(Object.entries(records).map(([name, bytes]) => {
    const part = result.slice(offset, offset + bytes.length);
    offset += bytes.length;
    return [name, part];
  }));
}

// What JavaScript leaves in a copy of the records.
export function expected(records, js) {
  const copy = Object.fromEntries(
    Object.entries(records).map(([name, bytes]) => [name, Uint8Array.from(bytes)]),
  );
  js(copy);
  return copy;
}

// Each case is { name, records, code, js }:
//   records  named byte arrays, such as { ship: ship.bytes }
//   code     (at) => Z80 to run, where at.ship is that record's address
//   js       (records) => the JavaScript that should do the same to a copy of them
export async function compareRecords(cases, options) {
  const results = await runZ80(cases.map((testCase) => recordCase(testCase, { banks: options?.banks })), options);
  cases.forEach(({ name, records, js }, i) => {
    assert.deepEqual(split(records, results[i]), expected(records, js), name ?? `case ${i}`);
  });
}
