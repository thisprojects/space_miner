// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Random } from '../../js/game/random.js';
import { Pool } from '../../js/game/pool.js';
import { Struct } from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = ['game/structs.asm', 'game/pool.asm', 'game/random.asm'];
const NUMBERS = 1000;

function sequence(seed) {
  return {
    name: `seed ${seed}`,
    records: { state: new Uint8Array(2), out: new Uint8Array(NUMBERS * 2) },
    code: (at) => `
        LOCAL next
        ld hl, ${at.state}
        ld de, ${seed}
        call random_seed
        ld ix, ${at.out}
        ld bc, ${NUMBERS}
next:
        ld hl, ${at.state}
        call random_next16
        ld (ix + 0), e
        ld (ix + 1), d
        inc ix
        inc ix
        dec bc
        ld a, b
        or c
        jr nz, next`,
    js: ({ state, out }) => {
      const random = new Random(state, 0);
      random.seed(seed);
      for (let i = 0; i < NUMBERS * 2; i += 2) {
        const value = random.next16();
        out[i] = value;
        out[i + 1] = value >> 8;
      }
    },
  };
}

// A pool of `count` records of `size` bytes, full of rubbish, with the records named in
// `used` marked active. `steps` are run on it in turn:
//   ['allocate']   writes whether it was full, then the record's offset
//   ['free', n]    frees record n
//   ['count']      writes the number in use
//   ['clear']
function scenario(name, count, size, used, steps) {
  const pool = new Uint8Array(count * size);
  // Other flag bits are set in free records too: only bit 0 means in use.
  for (let i = 0; i < pool.length; i++) pool[i] = (i * 7 + 2) | 2;
  for (let i = 0; i < count; i++) pool[i * size] = used.includes(i) ? 0x03 : 0x02;

  const registers = (at) => `        ld hl, ${at.pool}\n        ld bc, ${count * 256 + size}`;
  return {
    name,
    records: { pool, out: new Uint8Array(steps.length * 2) },
    code: (at) => steps.map(([step, n], i) => {
      const out = at.out + i * 2;
      if (step === 'free') return `        ld hl, ${at.pool + n * size}\n        call pool_free`;
      if (step === 'clear') return `${registers(at)}\n        call pool_clear`;
      if (step === 'count') {
        return `${registers(at)}\n        call pool_active_count\n        ld (${out}), a`;
      }
      return `        LOCAL full${i}
${registers(at)}
        call pool_allocate
        ld a, 1
        jr c, full${i}
        ld de, ${at.pool}
        sbc hl, de
        ld a, l
        ld (${out + 1}), a
        xor a
full${i}:
        ld (${out}), a`;
    }).join('\n'),
    js: (records) => {
      const copy = new Pool(Struct, count, size);
      copy.bytes.set(records.pool);
      steps.forEach(([step, n], i) => {
        if (step === 'free') copy.free(copy.records[n]);
        else if (step === 'clear') copy.clear();
        else if (step === 'count') records.out[i * 2] = copy.activeCount();
        else {
          const record = copy.allocate();
          records.out[i * 2] = record ? 0 : 1;
          if (record) records.out[i * 2 + 1] = record.base;
        }
      });
      records.pool.set(copy.bytes);
    },
  };
}

test('the random numbers match JavaScript for several seeds', { skip }, async () => {
  await compareRecords([1, 0, 0xace1, 1234].map(sequence), { includes });
});

test('pools allocate, free, clear and count as JavaScript does', { skip }, async () => {
  const two = [['allocate'], ['count'], ['allocate'], ['count']];
  await compareRecords([
    scenario('empty', 4, 8, [], two),
    scenario('a hole in the middle', 4, 8, [0, 2, 3], two),
    scenario('full', 4, 8, [0, 1, 2, 3], two),
    scenario('freed and reused', 4, 8, [0, 1, 2, 3], [['free', 2], ['count'], ['allocate']]),
    scenario('cleared', 8, 16, [1, 7], [['clear'], ['count'], ['allocate']]),
    scenario('one record', 1, 4, [], two),
    scenario('filled up', 8, 16, [], [...Array(9).fill(['allocate']), ['count']]),
  ], { includes });
});
