// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { move, shiftDown } from '../../js/game/motion.js';
import { nextDigits, addDigits, subtractDigits } from '../../js/game/bcd.js';
import { Random } from '../../js/game/random.js';
import { Struct } from '../../js/game/structs.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/motion.asm',
  'game/bcd.asm',
];

// Z80 which runs `body` `count` times, with IX stepping `step` bytes from `address`.
const each = (address, count, step, body) => `
        LOCAL next
        ld ix, ${address}
        ld b, ${count}
next:
        push bc
${body}
        ld de, ${step}
        add ix, de
        pop bc
        djnz next`;

const words = (values) => Uint8Array.from(values.flatMap((v) => [v & 0xff, (v >> 8) & 0xff]));
const word = (bytes, at) => bytes[at] | (bytes[at + 1] << 8);

test('records move and wrap as in JavaScript, over every edge', { skip }, async () => {
  const ys = [0, 1, 0x0100, 0x5000, 0x9f00, 0x9fff];
  const speeds = [0, 1, -1, 0x0180, -0x0180, 0x6000, -0x8000, 0x7fff];
  const bytes = new Uint8Array(ys.length * speeds.length * 16).fill(0xa5);
  const count = ys.length * speeds.length;
  let i = 0;
  for (const y of ys) {
    for (const speed of speeds) {
      const record = new Struct(bytes, i++ * 16);
      record.set16(s.MOVE_X, y ^ 0xff00); // x near both sides too
      record.set16(s.MOVE_Y, y);
      record.set16(s.MOVE_DX, speed);
      record.set16(s.MOVE_DY, speed);
    }
  }
  await compareRecords([{
    records: { pool: bytes },
    code: (at) => each(at.pool, count, 16, `
        push ix
        pop hl
        call motion_move`),
    js: ({ pool }) => {
      for (let n = 0; n < count; n++) move(new Struct(pool, n * 16));
    },
  }], { includes });
});

test('a signed shift rounds towards zero', { skip }, async () => {
  const values = [0, 1, -1, 3, -3, 63, -63, 64, -64, 127, -127, 255, -256, 1000, -1000,
    32767, -32768];
  await compareRecords([1, 2, 6, 8, 15].map((shift) => ({
    name: `by ${shift}`,
    records: { values: words(values) },
    code: (at) => each(at.values, values.length, 2, `
        ld e, (ix + 0)
        ld d, (ix + 1)
        ld b, ${shift}
        call motion_shift_down
        ld (ix + 0), e
        ld (ix + 1), d`),
    js: (records) => {
      records.values.set(words(values.map((value) => shiftDown(value, shift))));
    },
  })), { includes });
});

test('counting from 0 to 9999 matches, every step', { skip }, async () => {
  const STEPS = 9999;
  await compareRecords([{
    records: { value: new Uint8Array(2), sum: new Uint8Array(2) },
    code: (at) => `
        LOCAL next
        ld hl, 0
        ld bc, ${STEPS}
next:
        call bcd_next
        ld de, (${at.sum})              ; a running total shows each value was right
        ex de, hl
        add hl, de
        ld (${at.sum}), hl
        ex de, hl
        dec bc
        ld a, b
        or c
        jr nz, next
        ld (${at.value}), hl`,
    js: (records) => {
      let value = 0;
      let sum = 0;
      for (let i = 0; i < STEPS; i++) {
        value = nextDigits(value);
        sum = (sum + value) & 0xffff;
      }
      records.value.set(words([value]));
      records.sum.set(words([sum]));
    },
  }], { includes });
});

// 6 digits, from the game's own generator.
function digits(random) {
  let value = 0;
  for (let i = 0; i < 6; i++) value = (value << 4) | (random.next16() % 10);
  return value;
}

const three = (value) => [value & 0xff, (value >> 8) & 0xff, value >> 16];
const read3 = (bytes, at) => word(bytes, at) | (bytes[at + 2] << 16);

function sums(name, pairs, routine, operation) {
  return {
    name,
    records: { pairs: Uint8Array.from(pairs.flatMap(([a, b]) => [...three(a), ...three(b)])) },
    code: (at) => each(at.pairs, pairs.length, 6, `
        push ix
        pop hl
        ld d, h
        ld e, l
        inc de
        inc de
        inc de
        call ${routine}`),
    js: (records) => {
      for (let at = 0; at < records.pairs.length; at += 6) {
        const result = operation(read3(records.pairs, at), read3(records.pairs, at + 3));
        records.pairs.set(three(result), at);
      }
    },
  };
}

test('adding and subtracting carry, borrow and stop as JavaScript does', { skip }, async () => {
  const random = new Random();
  const edges = [[0, 0], [9, 1], [0x99, 1], [0x999, 1], [0x9999, 1], [0x99999, 1],
    [0x999999, 1], [0x500000, 0x500000], [0x999999, 0x999999], [0x999998, 1],
    [1, 1], [0x100000, 1], [0x090909, 0x010101], [0x555555, 0x444445]];
  const pairs = [...edges, ...Array.from({ length: 60 }, () => [digits(random), digits(random)])];
  // Subtracting needs the larger first. Digits compare as numbers do.
  const ordered = pairs.map(([a, b]) => (a < b ? [b, a] : [a, b]));
  await compareRecords([
    sums('add', pairs, 'bcd_add', addDigits),
    sums('subtract', ordered, 'bcd_subtract', subtractDigits),
  ], { includes });
});
