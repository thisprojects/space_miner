// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen } from '../../js/platform/screen.js';
import { Panel, FIELDS } from '../../js/platform/panel.js';
import { FLASH_FUEL, FLASH_HULL } from '../../js/game/constants.js';
import { Stats } from '../../js/game/stats.js';
import { Cargo } from '../../js/game/ore.js';
import { stillNeeded } from '../../js/game/level.js';
import { Tough } from '../../js/game/tough.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/bcd.asm',
  'game/level.asm', 'game/random.asm', 'platform/screen.asm', 'platform/text.asm', 'platform/font.asm',
  'platform/panel.asm', '../tests/spectrum/scout.asm', // which defines `tough`
];
const FRAME_T_STATES = 70908;

test('what is still needed matches JavaScript', { skip }, async () => {
  // required, delivered, carried
  const amounts = [[0, 0, 0], [5, 0, 0], [5, 2, 1], [5, 2, 3], [5, 4, 4], [0x10, 0, 1],
    [0x20, 0x09, 0x09], [0x20, 0x10, 0x10], [3, 0x9999, 0x9999], [0x9999, 0, 1]];
  await compareRecords(amounts.map(([required, delivered, carried], i) => {
    const type = i & 3;
    const stats = new Stats();
    const cargo = new Cargo();
    stats.set16(s.STATS_REQUIRED + type * 2, required);
    stats.set16(s.STATS_DELIVERED + type * 2, delivered);
    cargo.set16(s.CARGO_COUNTS + type * 2, carried);
    return {
      name: `${required} less ${delivered} and ${carried}`,
      records: { stats: stats.bytes, cargo: cargo.bytes, out: new Uint8Array(2) },
      code: (at) => `
        ld hl, ${at.stats}
        ld de, ${at.cargo}
        ld a, ${type}
        call level_still_needed
        ld (${at.out}), hl`,
      js: (records) => {
        const value = stillNeeded(new Stats(records.stats), new Cargo(records.cargo), type);
        records.out.set([value & 0xff, value >> 8]);
      },
    };
  }), { includes });
});

// Runs steps in Z80 and JavaScript and compares both screens and what each update redrew.
// A step is 'update', 'swap', ['flash', bits] or ['stats', 'cargo' or 'tough', offset, byte].
async function compare(steps) {
  const stats = new Stats();
  stats.reset();
  const cargo = new Cargo();
  let updates = 0;
  let red = 0; // the bars to show red, from the last 'flash' step
  const code = `        LOCAL over, stats, cargo
        jp over
stats:  DEFB ${Array.from(stats.bytes).join(', ')}
cargo:  DEFB ${Array.from(cargo.bytes).join(', ')}
over:
        call screen_init
        call panel_reset${steps.map((step) => {
    if (step === 'swap') return '\n        call screen_swap';
    if (step[0] === 'flash') {
      red = step[1];
      return '';
    }
    if (step !== 'update') return `\n        ld a, ${step[2]}\n        ld (${step[0]} + ${step[1]}), a`;
    return `
        ld c, ${red}
        ld hl, stats
        ld de, cargo
        call panel_update
        ld (H_SCRATCH + ${updates++}), a`;
  }).join('')}`;
  const results = await runZ80([[0xc000, 6140], [0xda80, 128], [0x4000, 6140], [0x5a80, 128],
    ['H_SCRATCH', updates]].map((result) => ({ code, result })), { includes });

  const screen = new Screen();
  const [drawnFirst, other] = [screen.drawing, screen.shown];
  const panel = new Panel();
  panel.reset(screen);
  const records = { stats, cargo, tough: new Tough() };
  const counts = [];
  let flash = 0;
  for (const step of steps) {
    if (step === 'swap') screen.swap();
    else if (step === 'update') counts.push(panel.update(screen, stats, cargo, flash, records.tough.state !== 0));
    else if (step[0] === 'flash') [, flash] = step;
    else records[step[0]].set8(step[1], step[2]);
  }

  assert.deepEqual([...results[4]], counts, 'fields redrawn by each update');
  [[drawnFirst, 0], [other, 2]].forEach(([buffer, first]) => {
    const wrong = [];
    for (let offset = 0; offset < 6140; offset++) {
      const { x, y } = screenPosition(offset);
      const want = buffer.bitmap[(y << 5) | (x >> 3)];
      if (results[first][offset] !== want) wrong.push({ column: x >> 3, line: y, want });
    }
    assert.deepEqual(wrong.slice(0, 8), [], `buffer ${first / 2}: ${wrong.length} bytes differ`);
    assert.deepEqual([...results[first + 1]], [...buffer.attributes.slice(640)], 'colours');
  });
  return counts;
}

test('the first draw, and a change reaching both screens', { skip }, async () => {
  const counts = await compare([
    'update', 'swap', 'update', 'swap', 'update',
    ['stats', s.STATS_CREDITS + 2, 0x12], ['stats', s.STATS_LEVEL, 0x07],
    ['stats', s.STATS_REQUIRED, 0x12], ['stats', s.STATS_REQUIRED + 6, 0x03],
    'update', 'swap', 'update',
    ['cargo', 0, 0x05], ['cargo', 6, 0x09], 'swap', 'update', 'swap', 'update', 'update',
  ]);
  assert.deepEqual(counts, [FIELDS.length, FIELDS.length, 0, 4, 4, 2, 2, 0]);
});

test('bars fill to any pixel, and the countdown comes and goes', { skip }, async () => {
  const bar = (fuel, hull) => [['stats', s.STATS_FUEL, fuel], ['stats', s.STATS_HULL, hull]];
  await compare([
    'update', ...bar(0, 1), ['stats', s.STATS_COUNTDOWN, 5], 'update', 'swap',
    ...bar(9, 79), 'update',
  ]);
  await compare([
    ...bar(7, 8), ['stats', s.STATS_COUNTDOWN, 3], 'update',
    ['stats', s.STATS_COUNTDOWN, 0], 'update',
  ]);
});

test('TOUGH takes the docking field when the asteroids are tough, and DOCK wins', { skip }, async () => {
  const counts = await compare([
    'update', 'swap', 'update', ['tough', 0, 1], 'update', 'swap', 'update',
    ['stats', s.STATS_COUNTDOWN, 3], 'update', ['stats', s.STATS_COUNTDOWN, 0], 'update',
    ['tough', 0, 2], 'update', ['tough', 0, 0], 'update', 'swap', 'update',
  ]);
  assert.deepEqual(counts.slice(2), [1, 1, 1, 1, 0, 1, 1]);
});

test('a low bar and its label go red and back', { skip }, async () => {
  const counts = await compare([
    'update', 'swap', 'update', ['flash', FLASH_FUEL], 'update', 'swap', 'update',
    ['flash', FLASH_HULL], 'update', ['flash', FLASH_FUEL | FLASH_HULL], 'update',
    ['flash', 0], 'update', 'swap', 'update',
  ]);
  assert.deepEqual(counts.slice(2), [1, 1, 1, 1, 1, 1]);
});

// Timed with the frame counter: 256 updates in which nothing changes.
test('T-states for an unchanged panel', { skip }, async (t) => {
  const [[frames]] = await runZ80([{
    code: `        LOCAL over, stats, cargo, again
        jp over
stats:  DEFS ${s.STATS_SIZE}
cargo:  DEFS ${s.CARGO_SIZE}
over:
        call screen_init
        call panel_reset
        ld c, 0
        ld hl, stats
        ld de, cargo
        call panel_update
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, 0
again:  push bc
        ld c, 0
        ld hl, stats
        ld de, cargo
        call panel_update
        pop bc
        djnz again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  }], { includes });
  const each = (frames * FRAME_T_STATES) / 256;
  t.diagnostic(`unchanged panel: ${frames} frames, about ${each.toFixed(0)} T-states`);
  assert.ok(frames > 0 && each < 15000, `${each}`);
});
