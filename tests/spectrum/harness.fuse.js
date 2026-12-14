// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing, SCRATCH } from '../../tools/fuse/harness.js';
import { SIN_TABLE } from '../../js/game/tables.js';

const skip = fuseMissing;

test('routines run and their results come back', { skip }, async () => {
  const [sum, table, screen, cleared] = await runZ80([
    {
      code: `
        ld a, 200
        add a, 100
        ld (H_SCRATCH), a`,
      result: ['H_SCRATCH', 1],
    },
    { code: '', result: ['SIN_TABLE', 32] },
    {
      code: `
        ld hl, 0x4000
        ld (hl), 0x81
        ld hl, 0x57FF
        ld (hl), 0x3C`,
      result: [0x4000, 6144 - 100],
    },
    { code: '', result: [0x4000, 4] },
  ], { includes: ['game/tables.asm'] });

  assert.equal(SCRATCH, 0xf400);
  assert.deepEqual([...sum], [44]);
  assert.deepEqual([...table], [...new Uint8Array(SIN_TABLE.buffer)]);
  assert.equal(screen[0], 0x81);
  assert.equal(screen.filter((value) => value !== 0).length, 1); // 0x57FF was not asked for
  assert.deepEqual([...cleared], [0, 0, 0, 0]); // the screen is cleared between cases
});

test('a routine that never returns fails', { skip }, async () => {
  const stuck = { code: 'stuck: jr stuck', result: ['H_SCRATCH', 1] };
  await assert.rejects(runZ80([stuck], { timeout: 15000 }), /did not finish/);
});
