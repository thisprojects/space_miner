import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pack, parse, source, OUTPUTS,
} from '../tools/music.js';
import { Music } from '../js/game/music.js';
import { TITLE_TUNE } from '../js/game/tune.js';
import { MUS_SIZE, MUS_ORDER } from '../js/game/structs.js';
import {
  TUNE_ORDER, TUNE_INSTRUMENTS, TUNE_PERIODS, TUNE_PATTERNS, TUNE_NOTE_OFF, TUNE_WAIT,
  TUNE_INSTRUMENT, TUNE_VOLUME,
} from '../js/game/constants.js';
import { tune } from './music-fixture.js';

const word = (bytes, at) => bytes[at] | (bytes[at + 1] << 8);

// Turns packed bytes back into what happens on each row, as [note, instrument, volume].
function unpack(bytes, id, channel) {
  const entry = word(bytes, TUNE_PATTERNS) + id * 7;
  const rows = bytes[entry];
  let at = word(bytes, entry + 1 + channel * 2);
  const out = [];
  let instrument = -1;
  let volume = 0xff;
  while (out.length < rows) {
    const code = bytes[at++];
    if (code >= TUNE_VOLUME) volume = code & 15;
    else if (code >= TUNE_INSTRUMENT) instrument = code & 15;
    else if (code >= TUNE_WAIT) for (let i = 0; i < (code & 63); i++) out.push(null);
    else if (code === TUNE_NOTE_OFF) out.push('off');
    else {
      out.push([word(bytes, word(bytes, TUNE_PERIODS) + code * 2), instrument, volume]);
      volume = 0xff;
    }
  }
  return out;
}

function expected({ patterns, periods }, id, channel) {
  return patterns[id].channels[channel].map(({ note, instrument, volume }) => {
    if (note === 0xff) return null;
    if (note === 0xfe || instrument === 0xff) return 'off';
    return [periods[note], instrument, volume];
  });
}

for (const [name, song] of [['the title tune', source()], ['the test tune', tune()]]) {
  test(`packing keeps every row of ${name}`, () => {
    const bytes = pack(song);
    assert.equal(bytes[0], song.ticksPerRow);
    assert.deepEqual([...bytes.slice(word(bytes, TUNE_ORDER), word(bytes, TUNE_ORDER) + bytes[1])],
      song.order);
    assert.equal(word(bytes, TUNE_INSTRUMENTS), word(bytes, TUNE_ORDER) + song.order.length);
    song.patterns.forEach((_, id) => {
      for (let c = 0; c < 3; c++) assert.deepEqual(unpack(bytes, id, c), expected(song, id, c));
    });
  });
}

test('the generated tune files are up to date', () => {
  for (const { path, render } of OUTPUTS) {
    const file = readFileSync(new URL(path, new URL('../tools/', import.meta.url)), 'utf8');
    assert.equal(file, render(pack(source())), `${path}: run node tools/music.js`);
  }
});

test('the title tune is under the 2 KB proposed', () => {
  assert.ok(TITLE_TUNE.length < 2048);
});

test('an export without its blocks is refused', () => {
  assert.throws(() => parse('order_table:\n defb 0\n'), /period_table/);
});

// The registers after each of `frames` ticks.
function play(bytes, frames, music = new Music()) {
  return Array.from({ length: frames }, () => {
    music.tick(bytes);
    return [...music.regs];
  });
}

const period = (regs, channel) => regs[channel * 2] | (regs[channel * 2 + 1] << 8);

test('the first frame plays the first row', () => {
  const [first] = play(pack(tune()), 1);
  assert.equal(period(first, 0), 3000 - 40 * 30);
  assert.equal(period(first, 1), 3000 - 10 * 30);
  assert.equal(first[7], 0b11111100); // tones on for A and B only, no noise
  assert.deepEqual(first.slice(8), [15, 9, 0]);
});

test('a row lasts the ticks the tune says, and envelopes step every frame', () => {
  const log = play(pack(tune()), 16);
  assert.deepEqual(log.slice(0, 7).map((r) => r[8]), [15, 14, 13, 12, 11, 10, 9]);
  assert.equal(period(log[5], 0), 1800);
  assert.equal(period(log[6], 0), 3000 - 52 * 30); // row 2, after two rows of 3 frames
  assert.equal(log[12][8], 0); // row 4 is a note off
  assert.equal(log[12][7] & 1, 1);
  assert.equal(log[15][8], 7); // row 5 has a fixed volume
});

test('an envelope returns to its loop step', () => {
  const log = play(pack(tune({ order: [0] })), 20);
  // Channel B holds instrument 1: after step 15 it goes back to step 4.
  assert.deepEqual(log.slice(12, 20).map((r) => r[9]), [9, 10, 11, 12, 1, 2, 3, 4]);
});

test('the order repeats for ever', () => {
  const bytes = pack(tune({ order: [0] }));
  const log = play(bytes, 8 * 3 * 3);
  assert.deepEqual(log.slice(24, 48), log.slice(48, 72));
  const music = new Music();
  play(pack(tune()), 8 * 3 + 100 * 3, music);
  assert.equal(music.u8(MUS_ORDER), 0);
});

test('stopping starts the tune again from the beginning', () => {
  const bytes = pack(tune());
  const music = new Music();
  const first = play(bytes, 40, music);
  music.stop();
  assert.deepEqual(play(bytes, 40, music), first);
  assert.equal(music.bytes.length, MUS_SIZE);
});
