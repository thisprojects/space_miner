// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Music } from '../../js/game/music.js';
import { TITLE_TUNE } from '../../js/game/tune.js';
import { MUS_REGS, MUS_SIZE } from '../../js/game/structs.js';
import { AY_REG_COUNT } from '../../js/game/constants.js';
import { pack } from '../../tools/music.js';
import { tune } from '../music-fixture.js';

const skip = fuseMissing;
const includes = ['game/constants.asm', 'game/structs.asm', 'game/music.asm'];

// Ticks the player, keeping the registers of the first `logged` frames and of the last
// `logged`, with `quiet` frames between that are only compared by where they leave it.
function run(name, song, logged, quiet) {
  const steps = [[logged, true, 0], [quiet, false, 0], [logged, true, logged]];
  return {
    name,
    records: {
      music: new Uint8Array(MUS_SIZE),
      song,
      log: new Uint8Array(2 * logged * AY_REG_COUNT),
    },
    code: (at) => {
      const tick = `        ld hl, ${at.music}
        ld de, ${at.song}
        call music_tick`;
      return steps.map(([frames, keep, first], part) => {
        if (keep) {
          return Array.from({ length: frames }, (_, i) => `${tick}
        ld hl, ${at.music + MUS_REGS}
        ld de, ${at.log + (first + i) * AY_REG_COUNT}
        ld bc, ${AY_REG_COUNT}
        ldir`).join('\n');
        }
        return `        LOCAL again${part}
        ld bc, ${frames}
again${part}:
        push bc
${tick}
        pop bc
        dec bc
        ld a, b
        or c
        jr nz, again${part}`;
      }).join('\n');
    },
    js: (records) => {
      const player = new Music(records.music, 0);
      for (const [frames, keep, first] of steps) {
        for (let i = 0; i < frames; i++) {
          player.tick(records.song);
          if (keep) records.log.set(player.regs, (first + i) * AY_REG_COUNT);
        }
      }
    },
  };
}

test('the title tune plays as in JavaScript, round its loop', { skip }, async () => {
  // 4 patterns of 32 rows of 6 frames are 768 frames a loop.
  await compareRecords([run('title', TITLE_TUNE, 90, 640)], { includes });
});

test('fixed volumes, note offs, long waits and looping envelopes match', { skip }, async () => {
  const song = pack(tune());
  await compareRecords([
    run('test tune', song, 75, 200),
    run('one pattern', pack(tune({ order: [0], ticksPerRow: 1 })), 60, 33),
  ], { includes });
});
