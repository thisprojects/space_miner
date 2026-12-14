// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Keyboard } from '../../js/platform/input.js';
import { Input, INPUT_SIZE } from '../../js/game/input.js';

const skip = fuseMissing;
const includes = ['game/input.asm', 'platform/input.asm'];

// Where each key is on the Spectrum: [half row read, bit]. The rows are A-G, Q-T, Enter-H
// and Space-B, in the order the routine reads them.
const MATRIX = {
  KeyA: [0, 0], KeyS: [0, 1], KeyD: [0, 2], KeyW: [1, 1], KeyR: [1, 3], KeyL: [2, 1],
  Space: [3, 0], KeyM: [3, 2],
};

function rows(keys) {
  const read = [0xff, 0xff, 0xff, 0xff];
  for (const [row, bit] of keys.map((key) => (Array.isArray(key) ? key : MATRIX[key]))) {
    read[row] &= ~(1 << bit);
  }
  return read;
}

// Each update is a list of the keys down during it. The same go to the browser's keyboard.
function sequence(name, updates) {
  return {
    name,
    records: { input: new Uint8Array(updates.length * INPUT_SIZE) },
    code: (at) => `        call input_init${updates.map((keys, i) => `
        ld hl, ${rows(keys)[0] | (rows(keys)[1] << 8)}
        ld (input_rows), hl
        ld hl, ${rows(keys)[2] | (rows(keys)[3] << 8)}
        ld (input_rows + 2), hl
        ld hl, ${at.input + i * INPUT_SIZE}
        call input_apply`).join('')}`,
    js: (records) => {
      const keyboard = new Keyboard();
      let down = [];
      updates.forEach((keys, i) => {
        const names = keys.filter((key) => !Array.isArray(key));
        for (const key of down) if (!names.includes(key)) keyboard.keyUp(key);
        for (const key of names) keyboard.keyDown(key);
        down = names;
        keyboard.read(new Input(records.input, i * INPUT_SIZE));
      });
    },
  };
}

test('each key sets its own action, and other keys set none', { skip }, async () => {
  // Every other key of the four half rows.
  const others = [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3, 4].map((bit) => [row, bit]))
    .filter(([row, bit]) => !Object.values(MATRIX).some(([r, b]) => r === row && b === bit));
  await compareRecords([
    sequence('one at a time', Object.keys(MATRIX).flatMap((key) => [[key], []])),
    sequence('all other keys', [others]),
    sequence('all the game keys', [Object.keys(MATRIX)]),
    sequence('nothing', [[]]),
  ], { includes });
});

test('a press lasts one update, however long the key is held', { skip }, async () => {
  await compareRecords([sequence('holding and adding keys', [
    ['KeyW'], ['KeyW'], ['KeyW', 'Space'], ['KeyW', 'Space'], ['Space'], [], ['Space'],
    ['Space', 'KeyA', 'KeyD'], ['KeyA'], ['KeyA', 'KeyM'],
  ])], { includes });
});

// No key is down in the emulator, so this shows the port is read and reads as idle.
test('the keyboard is read as idle when nothing is pressed', { skip }, async () => {
  await compareRecords([{
    records: { input: Uint8Array.of(0xff, 0xff), rows: new Uint8Array(4) },
    code: (at) => `
        call input_init
        ld hl, ${at.input}
        call input_read
        ld a, (input_rows)
        or 0xE0                         ; bits 5-7 are not keys
        ld (${at.rows}), a
        ld a, (input_rows + 1)
        or 0xE0
        ld (${at.rows + 1}), a
        ld a, (input_rows + 2)
        or 0xE0
        ld (${at.rows + 2}), a
        ld a, (input_rows + 3)
        or 0xE0
        ld (${at.rows + 3}), a`,
    js: (records) => {
      records.input.fill(0);
      records.rows.fill(0xff);
    },
  }], { includes });
});
