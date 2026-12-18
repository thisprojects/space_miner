// Runs in Fuse: npm run test:spectrum
//
// The ore countdown: its logic and its screen, against js/game/tally.js and js/platform/tally.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords, recordCase } from '../../tools/fuse/records.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Tally, startTally, tallyBonus, updateTally } from '../../js/game/tally.js';
import { Cargo } from '../../js/game/ore.js';
import { Stats } from '../../js/game/stats.js';
import { Input, ACTION_FIRE, INPUT_PRESSED } from '../../js/game/input.js';
import { Screen } from '../../js/platform/screen.js';
import { Panel } from '../../js/platform/panel.js';
import { drawTallyScreen, drawTallyNumbers } from '../../js/platform/tally.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/bcd.asm',
  'game/motion.asm', 'game/ship.asm', 'game/random.asm', 'game/level.asm', 'game/ore.asm', '../tests/spectrum/scout.asm',
  'game/pool.asm', 'game/collision.asm', 'game/asteroid.asm', 'game/mothership.asm', 'game/tally.asm',
];
const screenIncludes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/bcd.asm', 'game/random.asm',
  'game/level.asm', 'platform/screen.asm', 'platform/text.asm', 'platform/font.asm',
  'platform/panel.asm', 'platform/tally.asm', '../tests/spectrum/tally-records.asm', '../tests/spectrum/scout.asm',
];

// Each entry: the digits aboard of each type, whether the bonus is due, and the updates on
// which Space is pressed.
const GAMES = [
  [[0, 0, 0, 0], false, [3]],
  [[2, 0, 3, 0], false, []],
  [[0, 0, 0, 1], true, []],
  [[3, 2, 2, 2], true, []],
  [[0x12, 0, 0, 0x05], false, [20]],
  [[0x1234, 0x9999, 0x0100, 0x0001], true, [1, 4]],
  [[5, 5, 5, 5], true, [13, 14, 30]],
];
const UPDATES = 40;

function cargoOf(counts) {
  const cargo = new Cargo(new Uint8Array(s.CARGO_SIZE), 0);
  counts.forEach((n, type) => cargo.set16(s.CARGO_COUNTS + type * 2, n));
  return cargo;
}

test('the countdown matches JavaScript, update by update', { skip }, async () => {
  const cases = GAMES.map(([counts, bonus, presses], c) => ({
    name: `game ${c}, pay ${1 + (c % 3)}`,
    records: {
      tally: new Uint8Array(s.TALLY_SIZE).fill(0xaa),
      cargo: cargoOf(counts).bytes,
      input: new Uint8Array(2),
      out: new Uint8Array(1 + UPDATES * 2),
    },
    code: (a) => `
        ld a, ${1 + (c % 3)}
        ld (zone + ${s.ZONE_PAY}), a
        ld hl, ${a.tally}
        ld de, ${a.cargo}
        call tally_start
        ld a, 0
        rla
        ld (${a.out}), a
${bonus ? `        ld hl, ${a.tally}\n        call tally_bonus` : ''}
${Array.from({ length: UPDATES }, (_, i) => `
        ld a, ${presses.includes(i) ? ACTION_FIRE : 0}
        ld (${a.input + INPUT_PRESSED}), a
        ld hl, ${a.tally}
        ld de, ${a.input}
        call tally_update
        ld a, 0
        rla
        ld (${a.out + 1 + i * 2}), a
        ld a, (${a.tally + s.TALLY_LOT})
        ld (${a.out + 2 + i * 2}), a`).join('')}`,
    js: (r) => {
      const tally = new Tally(r.tally, 0);
      const input = new Input(r.input, 0);
      r.out[0] = startTally(tally, new Cargo(r.cargo, 0)) ? 1 : 0;
      if (bonus) tallyBonus(tally);
      for (let i = 0; i < UPDATES; i++) {
        input.set8(INPUT_PRESSED, presses.includes(i) ? ACTION_FIRE : 0);
        r.out[1 + i * 2] = updateTally(tally, input, 1 + (c % 3)) ? 1 : 0;
        r.out[2 + i * 2] = tally.u8(s.TALLY_LOT);
      }
    },
  }));
  await compareRecords(cases, { includes });
});

function differences(bytes, bitmap) {
  const wrong = [];
  for (let offset = 0; offset < bytes.length; offset++) {
    const { x, y } = screenPosition(offset);
    const want = bitmap[(y << 5) | (x >> 3)];
    if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
  }
  return wrong.slice(0, 8);
}

// A tally part way through its count, as bytes.
function partWay() {
  const tally = new Tally();
  startTally(tally, cargoOf([0x1234, 2, 0, 7]));
  tallyBonus(tally);
  const input = new Input();
  for (let i = 0; i < 40; i++) updateTally(tally, input);
  return tally;
}

test('the countdown screen looks as in JavaScript, and the panel comes back', { skip }, async () => {
  const tally = partWay();
  const stats = new Stats(new Uint8Array(s.STATS_SIZE), 0);
  stats.reset();

  const shown = new Screen();
  new Panel().reset(shown);
  shown.clearPanel();
  drawTallyScreen(shown);
  drawTallyNumbers(shown, tally);

  const left = new Screen();
  const panel = new Panel();
  panel.reset(left);
  left.clearPanel();
  panel.frame(left);

  const show = `        call screen_init
        call panel_reset
        call tally_enter
        call tally_numbers`;
  const leave = `        call screen_init
        call panel_reset
        call tally_enter
        call tally_numbers
        call screen_clear_playfield
        call tally_leave`;
  const cases = [show, leave].flatMap((code) => [[0xc000, 6140], [0xda80, 128]].map((result) => ({
    ...recordCase({ records: { tally: tally.bytes }, code: () => code }),
    result,
  })));
  const [showBitmap, showColours, leftBitmap, leftColours] = await runZ80(cases, { includes: screenIncludes });
  assert.deepEqual(differences(showBitmap, shown.drawing.bitmap), [], 'the countdown screen');
  assert.deepEqual([...showColours], [...shown.drawing.attributes.slice(640)], 'its colours');
  assert.deepEqual(differences(leftBitmap, left.drawing.bitmap), [], 'the panel again');
  assert.deepEqual([...leftColours], [...left.drawing.attributes.slice(640)], 'the panel colours');
});
