import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Effects } from '../js/game/effects.js';
import { SND_SIZE, SND_CHANNELS, CHAN_EFFECT, CHAN_SIZE } from '../js/game/structs.js';
import {
  effect, TABLE, ENGINE, LAUNCH, EXPLOSION, PICKUP, WARNING, HIT, WRAP_UP, WRAP_DOWN,
  LAUNCH_TOO,
} from './effects-fixture.js';

function fresh() {
  const effects = new Effects();
  effects.reset();
  return effects;
}

const regs = (e) => [...e.regs];
const SILENT = [0, 0, 0, 0, 0, 0, 0, 0xff, 0, 0, 0];

// Which effect is on each channel, by number (-1 for none).
const playing = (e) => [0, 1, 2].map((c) => e.u8(SND_CHANNELS + c * CHAN_SIZE + CHAN_EFFECT) - 1);

test('a new player is silent, with every tone and noise off', () => {
  assert.equal(new Effects().bytes.length, SND_SIZE);
  const e = fresh();
  assert.deepEqual(regs(e), SILENT);
  e.update(TABLE);
  assert.deepEqual(regs(e), SILENT);
});

test('an effect sets the tone, volume and mixer, and slides and fades', () => {
  const table = effect({ priority: 1, length: 3, period: 0x123, slope: 2, volume: 5, fade: 2 });
  const e = fresh();
  assert.equal(e.request(table, 0), true);
  const seen = [];
  for (let i = 0; i < 5; i++) {
    e.update(table);
    seen.push(regs(e));
  }
  // Channel A has tone and no noise: mixer bit 0 clear. Channels B, C and the noise are off.
  assert.deepEqual(seen[0], [0x23, 0x01, 0, 0, 0, 0, 0, 0xfe, 5, 0, 0]);
  assert.deepEqual(seen[1], [0x25, 0x01, 0, 0, 0, 0, 0, 0xfe, 5, 0, 0]);
  assert.deepEqual(seen[2], [0x27, 0x01, 0, 0, 0, 0, 0, 0xfe, 4, 0, 0]);
  // Three updates, then the channel is free and silent.
  assert.equal(seen[3][8], 0);
  assert.equal(seen[3][7], 0xff);
  assert.deepEqual(playing(e), [-1, -1, -1]);
});

test('the echo flag plucks the volume again every 4 updates, each pluck quieter', () => {
  const table = effect({ priority: 1, length: 12, period: 0x100, volume: 14, fade: 1, noise: 0x20 });
  const e = fresh();
  e.request(table, 0);
  const volumes = [];
  for (let i = 0; i < 12; i++) {
    e.update(table);
    volumes.push(regs(e)[8]);
  }
  // The fade drops 1 each update (after the first); each run of 4 dips by 0, 2, 4 and 6.
  assert.deepEqual(volumes, [14, 11, 8, 5, 10, 7, 4, 1, 6, 3, 0, 0]);
});

test('noise turns on its mixer bit and sets the shared period', () => {
  const e = fresh();
  e.request(TABLE, EXPLOSION);
  e.update(TABLE);
  assert.equal(e.regs[6], 20);
  assert.equal(e.regs[7], 0b11110111 & 0xff); // noise on A: bit 3 clear; tone off on all
  e.request(TABLE, HIT); // tone and noise on channel B
  e.update(TABLE);
  assert.equal(e.regs[6], 8); // the last channel with noise sets the period
  assert.equal(e.regs[7], 0b11100101);
});

test('the noise period is kept when no channel has noise', () => {
  const e = fresh();
  e.request(TABLE, EXPLOSION);
  for (let i = 0; i < 30; i++) e.update(TABLE);
  assert.deepEqual(playing(e), [-1, -1, -1]);
  assert.equal(e.regs[6], 20);
});

test('the period wraps at 12 bits, up and down', () => {
  const e = fresh();
  e.request(TABLE, WRAP_UP);
  e.update(TABLE);
  assert.equal(e.regs[0] | (e.regs[1] << 8), 0xff0);
  e.update(TABLE);
  assert.equal(e.regs[0] | (e.regs[1] << 8), (0xff0 + 100) & 0xfff);
  const d = fresh();
  d.request(TABLE, WRAP_DOWN);
  d.update(TABLE);
  d.update(TABLE);
  assert.equal(d.regs[0] | (d.regs[1] << 8), (0x10 - 128) & 0xfff);
});

test('a volume never drops below 0', () => {
  const table = effect({ priority: 1, length: 30, period: 5, volume: 2, fade: 1 });
  const e = fresh();
  e.request(table, 0);
  const volumes = [];
  for (let i = 0; i < 6; i++) { e.update(table); volumes.push(e.regs[8]); }
  assert.deepEqual(volumes, [2, 1, 0, 0, 0, 0]);
});

test('a request fills the free channels in turn', () => {
  const e = fresh();
  assert.equal(e.request(TABLE, ENGINE), true);
  assert.equal(e.request(TABLE, PICKUP), true);
  assert.equal(e.request(TABLE, WARNING), true);
  assert.deepEqual(playing(e), [ENGINE, PICKUP, WARNING]);
});

test('an effect already playing is not started again', () => {
  const e = fresh();
  assert.equal(e.request(TABLE, ENGINE), true);
  e.update(TABLE);
  assert.equal(e.request(TABLE, ENGINE), false);
  assert.deepEqual(playing(e), [ENGINE, -1, -1]);
  // Asked for each update, the engine keeps going and restarts once it ends.
  let starts = 0;
  for (let i = 0; i < 12; i++) {
    if (e.request(TABLE, ENGINE)) starts++;
    e.update(TABLE);
  }
  assert.equal(starts, 3);
});

test('a higher priority takes the channel of the lowest, and never the reverse', () => {
  const e = fresh();
  e.request(TABLE, WARNING); // 10
  e.request(TABLE, EXPLOSION); // 8
  e.request(TABLE, HIT); // 7
  assert.deepEqual(playing(e), [WARNING, EXPLOSION, HIT]);
  assert.equal(e.request(TABLE, PICKUP), false); // 4 is below everything playing
  assert.equal(e.request(TABLE, ENGINE), false);
  assert.deepEqual(playing(e), [WARNING, EXPLOSION, HIT]);
  assert.equal(e.request(TABLE, LAUNCH), false); // 5 is below 7, 8 and 10
  const f = fresh();
  f.request(TABLE, ENGINE); // 1
  f.request(TABLE, PICKUP); // 4
  f.request(TABLE, LAUNCH); // 5
  assert.equal(f.request(TABLE, EXPLOSION), true); // takes the engine's channel
  assert.deepEqual(playing(f), [EXPLOSION, PICKUP, LAUNCH]);
  assert.equal(f.request(TABLE, HIT), true); // takes the pickup's
  assert.deepEqual(playing(f), [EXPLOSION, HIT, LAUNCH]);
});

test('an equal priority does not take a channel', () => {
  const e = fresh();
  e.request(TABLE, LAUNCH);
  e.request(TABLE, WARNING);
  e.request(TABLE, EXPLOSION);
  assert.equal(e.request(TABLE, LAUNCH_TOO), false);
  assert.deepEqual(playing(e), [LAUNCH, WARNING, EXPLOSION]);
});

test('the same requests give the same registers every time', () => {
  const script = [LAUNCH, -1, EXPLOSION, -1, -1, WARNING, ENGINE, -1, HIT, PICKUP, -1, -1];
  const run = () => {
    const e = fresh();
    const log = [];
    for (const step of script) {
      if (step >= 0) e.request(TABLE, step);
      e.update(TABLE);
      log.push(regs(e));
    }
    return log;
  };
  assert.deepEqual(run(), run());
});
