// Compares Z80 routines with their JavaScript originals: the same records go to both, and
// the bytes left behind must be the same.
import assert from 'node:assert/strict';
import { runZ80 } from './harness.js';
import { RECORDS, RECORDS_SIZE } from './dump.js';

// Each record's address when they are laid end to end from RECORDS.
export function layout(records) {
  const at = {};
  let size = 0;
  for (const [name, bytes] of Object.entries(records)) {
    at[name] = RECORDS + size;
    size += bytes.length;
  }
  if (size > RECORDS_SIZE) throw new RangeError(`${size} bytes of records do not fit`);
  return { at, size };
}

function defb(bytes) {
  const lines = [];
  for (let i = 0; i < bytes.length; i += 16) {
    lines.push(`        DEFB ${Array.from(bytes.subarray(i, i + 16)).join(', ')}`);
  }
  return lines.join('\n');
}

// A harness case which loads the records and then runs `code(at)`.
export function recordCase({ records, code }) {
  const { at, size } = layout(records);
  return {
    code: `
        LOCAL data, over
        ld hl, data
        ld de, ${RECORDS}
        ld bc, ${size}
        ldir
        jp over
data:
${Object.values(records).map(defb).join('\n')}
over:
${code(at)}`,
    result: [RECORDS, size],
    data: size,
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
  const results = await runZ80(cases.map(recordCase), options);
  cases.forEach(({ name, records, js }, i) => {
    assert.deepEqual(split(records, results[i]), expected(records, js), name ?? `case ${i}`);
  });
}
