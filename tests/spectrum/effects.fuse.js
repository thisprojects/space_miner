// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Effects } from '../../js/game/effects.js';
import { SND_REGS, SND_SIZE } from '../../js/game/structs.js';
import { EFFECT_TABLE } from '../../js/game/tables.js';
import {
  AY_REG_COUNT, EFFECT_WARNING, EFFECT_LASER_ON, EFFECT_LASER_OFF,
} from '../../js/game/constants.js';
import {
  effect, TABLE, EFFECT_COUNT, ENGINE, LAUNCH, EXPLOSION, PICKUP, WARNING, HIT, LAUNCH_TOO,
} from '../effects-fixture.js';

const skip = fuseMissing;
const includes = ['game/constants.asm', 'game/structs.asm', 'game/effects.asm',
  'platform/sound.asm'];
const FRAME_T_STATES = 70908;

// A script is a list of effect numbers to request, -1 for an update and -2 for an update that
// is not logged. The Z80 notes whether each request started (0xFF) and the registers after
// each logged update.
function run(name, script, table = TABLE) {
  const updates = script.filter((step) => step === -1).length;
  const requests = script.filter((step) => step >= 0).length;
  return {
    name,
    records: {
      sound: (() => { const e = new Effects(); e.reset(); return e.bytes; })(),
      table,
      started: new Uint8Array(requests),
      log: new Uint8Array(updates * AY_REG_COUNT),
    },
    code: (at) => {
      let request = 0;
      let update = 0;
      const lines = [];
      for (const step of script) {
        lines.push('        ld hl, ' + at.sound, '        ld de, ' + at.table);
        if (step >= 0) {
          lines.push(`        ld a, ${step}`, '        call effects_request', '        sbc a, a',
            `        ld (${at.started + request++}), a`);
        } else if (step === -2) {
          lines.push('        call effects_update');
        } else {
          lines.push('        call effects_update', `        ld hl, ${at.sound + SND_REGS}`,
            `        ld de, ${at.log + update++ * AY_REG_COUNT}`, `        ld bc, ${AY_REG_COUNT}`,
            '        ldir');
        }
      }
      return lines.join('\n');
    },
    js: (records) => {
      const player = new Effects(records.sound, 0);
      let request = 0;
      let update = 0;
      for (const step of script) {
        if (step >= 0) {
          records.started[request++] = player.request(records.table, step) ? 0xff : 0;
        } else if (step === -2) {
          player.update(records.table);
        } else {
          player.update(records.table);
          records.log.set(player.regs, update++ * AY_REG_COUNT);
        }
      }
    },
  };
}

const U = -1;

test('every effect plays to its end, alone', { skip }, async () => {
  const cases = [];
  for (let id = 0; id < EFFECT_COUNT; id++) {
    cases.push(run(`effect ${id}`, [id, ...Array(40).fill(U), ...Array(220).fill(-2), ...Array(4).fill(U)]));
  }
  await compareRecords(cases, { includes });
});

test('priorities: free channels, taking the lowest, equal and the same effect', { skip }, async () => {
  const u = (n) => Array(n).fill(U);
  await compareRecords([
    run('three at once', [ENGINE, PICKUP, WARNING, ...u(20)]),
    run('a fourth that is lower', [WARNING, EXPLOSION, HIT, PICKUP, ENGINE, LAUNCH, ...u(30)]),
    run('a fourth that is higher', [ENGINE, PICKUP, LAUNCH, EXPLOSION, ...u(3), HIT, ...u(30)]),
    run('equal priority', [LAUNCH, WARNING, EXPLOSION, LAUNCH_TOO, ...u(15)]),
    run('the same effect twice', [ENGINE, U, ENGINE, U, ENGINE, U, ENGINE, U, ENGINE, ...u(8)]),
    run('a channel freed and used again', [ENGINE, PICKUP, ...u(7), WARNING, EXPLOSION, ...u(40)]),
  ], { includes });
});

test('the alarm and the laser beeps, with their octaves and gaps', { skip }, async () => {
  const notes = [EFFECT_WARNING, EFFECT_LASER_ON, EFFECT_LASER_OFF]
    .map((id) => run(`effect ${id}`, [id, ...Array(14).fill(U)], EFFECT_TABLE));
  await compareRecords(notes, { includes });
});

test('random requests and updates', { skip }, async () => {
  let seed = 4242;
  const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  const cases = [];
  for (let c = 0; c < 10; c++) {
    const script = [];
    for (let i = 0; i < 160; i++) script.push(random(3) === 0 ? random(EFFECT_COUNT) : U);
    cases.push(run(`random script ${c}`, script));
  }
  await compareRecords(cases, { includes });
});

test('sound_flush leaves the records alone', { skip }, async () => {
  const sound = new Uint8Array(SND_SIZE).fill(0x55);
  await compareRecords([{
    name: 'flush',
    records: { sound },
    code: (at) => `
        ld hl, ${at.sound + SND_REGS}
        call sound_flush`,
    js: () => {},
  }], { includes });
});

test('T-states for one update of the player with all three channels busy', { skip }, async (t) => {
  const REPEATS = 300;
  const long = Uint8Array.from([
    effect({ priority: 2, length: 255, period: 0x200, slope: 1, volume: 15, fade: 255 }),
    effect({ priority: 3, length: 255, period: 0x100, slope: 255, volume: 15, noise: 9 }),
    effect({ priority: 4, length: 255, period: 0x80, volume: 15, fade: 200, noise: 4 }),
  ].flatMap((e) => [...e]));
  const sound = new Effects();
  sound.reset();
  const bytes = [...sound.bytes, ...long];
  const request = (id) => `        ld hl, t_sound
        ld de, t_table
        ld a, ${id}
        call effects_request`;
  const body = (calls) => ({
    code: `        LOCAL again, t_sound, t_table, over
        call screen_init
        jp over
t_sound:
        DEFB ${[...sound.bytes].join(', ')}
t_table:
        DEFB ${[...long].join(', ')}
over:
${request(0)}
${request(1)}
${request(2)}
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld bc, ${REPEATS}
again:  push bc
${calls}
        pop bc
        dec bc
        ld a, b
        or c
        jr nz, again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
    data: bytes.length,
  });
  const update = `        ld hl, t_sound
        ld de, t_table
        call effects_update`;
  const flush = `        ld hl, t_sound + ${SND_REGS}
        call sound_flush`;
  const time = async (calls) => {
    const [frames] = (await runZ80([body(calls)], {
      includes: [...includes, 'platform/screen.asm', 'game/tables.asm', 'platform/line.asm'],
    }))[0];
    return (frames * FRAME_T_STATES) / REPEATS;
  };
  const nothing = await time('');
  const player = (await time(update)) - nothing;
  const both = (await time(`${update}\n${flush}`)) - nothing;
  t.diagnostic(`effects_update ${Math.round(player)} T-states, with sound_flush ${Math.round(both)}`
    + ` (${((both / (2 * FRAME_T_STATES)) * 100).toFixed(1)}% of an update)`);
  assert.ok(both > player && player > 0);
});
