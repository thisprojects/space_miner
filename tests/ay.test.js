import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AyChip, AY_CLOCK, TICK_HZ, VOLUME_LEVELS, NOISE_PERIOD_LENGTH,
  REG_NOISE, REG_MIXER, REG_VOLUME_A, REG_ENV_FINE, REG_ENV_COARSE, REG_ENV_SHAPE,
} from '../js/platform/ay.js';

const ticks = (chip, n) => { for (let i = 0; i < n; i++) chip.tick(); };

// A chip with channel A giving a plain tone of the given period at full volume.
function toneChip(period) {
  const chip = new AyChip();
  chip.write(0, period & 0xff);
  chip.write(1, period >> 8);
  chip.write(REG_MIXER, 0b111110); // tone A on, everything else off
  chip.write(REG_VOLUME_A, 15);
  return chip;
}

test('the tone output flips every `period` ticks', () => {
  for (const period of [1, 2, 7, 251, 4095]) {
    const chip = toneChip(period);
    const flips = [];
    let last = chip.toneOut[0];
    for (let t = 1; t <= period * 6; t++) {
      chip.tick();
      if (chip.toneOut[0] !== last) { flips.push(t); last = chip.toneOut[0]; }
    }
    assert.deepEqual(flips, [1, 2, 3, 4, 5, 6].map((n) => n * period), `period ${period}`);
  }
});

test('a tick is 8 clocks, so the pitch is clock / (16 * period)', () => {
  assert.equal(TICK_HZ, AY_CLOCK / 8);
  // C4 on the Spectrum is period 424: 1773400 / (16 * 424) = 261.4 Hz.
  assert.ok(Math.abs(TICK_HZ / (2 * 424) - 261.4) < 0.1);
});

test('period 0 plays as 1, and the coarse register keeps 4 bits', () => {
  const chip = toneChip(0);
  assert.equal(chip.tonePeriod[0], 1);
  chip.write(0, 0x34);
  chip.write(1, 0xff);
  assert.equal(chip.tonePeriod[0], 0xf34);
  assert.equal(chip.regs[1], 0x0f);
});

test('the noise register keeps 5 bits and the volume register 5', () => {
  const chip = new AyChip();
  chip.write(REG_NOISE, 0xff);
  assert.equal(chip.regs[REG_NOISE], 0x1f);
  chip.write(REG_VOLUME_A, 0xff);
  assert.equal(chip.regs[REG_VOLUME_A], 0x1f);
  chip.write(REG_ENV_SHAPE, 0xff);
  assert.equal(chip.regs[REG_ENV_SHAPE], 0x0f);
  chip.write(14, 5); // there is no register 14
  assert.equal(chip.regs.length, 14);
});

test('noise is a 17-bit register that repeats after 131071 steps', () => {
  const chip = new AyChip();
  chip.write(REG_NOISE, 1);
  const start = chip.noiseShift;
  let ones = 0;
  const firstOutputs = [];
  for (let step = 1; step <= NOISE_PERIOD_LENGTH; step++) {
    ticks(chip, 2); // one noise step in every two ticks at period 1
    ones += chip.noiseOut();
    if (step <= 20) firstOutputs.push(chip.noiseOut());
    if (step < NOISE_PERIOD_LENGTH) assert.notEqual(chip.noiseShift, start);
  }
  assert.equal(chip.noiseShift, start);
  assert.equal(ones, 65536);
  // From the start state 1 the single set bit walks down 16 places before it reaches the output.
  assert.deepEqual(firstOutputs.slice(0, 16), new Array(16).fill(0));
  assert.equal(firstOutputs[16], 1);
});

test('noise steps once every 2 * period ticks', () => {
  const chip = new AyChip();
  chip.write(REG_NOISE, 5);
  let changes = 0;
  let last = chip.noiseShift;
  for (let t = 0; t < 2000; t++) {
    chip.tick();
    if (chip.noiseShift !== last) { changes++; last = chip.noiseShift; }
  }
  assert.equal(changes, 200);
});

test('the volume steps rise to 1 and each is louder than the last', () => {
  assert.equal(VOLUME_LEVELS.length, 16);
  assert.equal(VOLUME_LEVELS[0], 0);
  assert.equal(VOLUME_LEVELS[15], 1);
  for (let i = 1; i < 16; i++) assert.ok(VOLUME_LEVELS[i] > VOLUME_LEVELS[i - 1]);
});

test('the mixer switches tone and noise on with 0 bits', () => {
  const chip = new AyChip();
  chip.write(REG_VOLUME_A, 9);
  // Nothing switched on: the output stays high at the set volume.
  assert.equal(chip.level(0), 9);
  assert.equal(chip.level(1), 0);
  chip.write(REG_MIXER, 0b111110); // tone A on
  chip.write(0, 3);
  const seen = new Set();
  for (let t = 0; t < 20; t++) { chip.tick(); seen.add(chip.level(0)); }
  assert.deepEqual([...seen].sort(), [0, 9]);
});

test('bit 4 of a volume register takes the level from the envelope', () => {
  const chip = new AyChip();
  chip.write(REG_VOLUME_A + 1, 0x10 | 3);
  chip.write(REG_ENV_FINE, 1);
  chip.write(REG_ENV_SHAPE, 4); // rises, then silent
  assert.equal(chip.level(1), 0);
  ticks(chip, 2 * 5);
  assert.equal(chip.level(1), 5);
});

const D = [...Array(16).keys()].reverse();
const U = [...Array(16).keys()];
const Z = new Array(16).fill(0);
const F = new Array(16).fill(15);
const SHAPES = [
  [0, [D, Z, Z]], [1, [D, Z, Z]], [2, [D, Z, Z]], [3, [D, Z, Z]],
  [4, [U, Z, Z]], [5, [U, Z, Z]], [6, [U, Z, Z]], [7, [U, Z, Z]],
  [8, [D, D, D]], [9, [D, Z, Z]], [10, [D, U, D]], [11, [D, F, F]],
  [12, [U, U, U]], [13, [U, F, F]], [14, [U, D, U]], [15, [U, Z, Z]],
];

test('all 16 envelope shapes follow the chip', () => {
  for (const [shape, parts] of SHAPES) {
    const chip = new AyChip();
    chip.write(REG_ENV_FINE, 1);
    chip.write(REG_ENV_SHAPE, shape);
    const levels = [chip.envLevel];
    for (let step = 1; step < 48; step++) {
      ticks(chip, 2);
      levels.push(chip.envLevel);
    }
    assert.deepEqual(levels, parts.flat(), `shape ${shape}`);
  }
});

test('an envelope step takes 2 * period ticks, and a new shape restarts it', () => {
  const chip = new AyChip();
  chip.write(REG_ENV_FINE, 0x04);
  chip.write(REG_ENV_COARSE, 0x01); // 260
  chip.write(REG_ENV_SHAPE, 4);
  ticks(chip, 2 * 260 - 1);
  assert.equal(chip.envLevel, 0);
  ticks(chip, 1);
  assert.equal(chip.envLevel, 1);
  chip.write(REG_ENV_SHAPE, 4);
  assert.equal(chip.envLevel, 0);
});

test('rendered samples have the pitch the period gives', () => {
  const rate = 44100;
  const period = 252; // about 440 Hz
  const chip = toneChip(period);
  const out = new Float32Array(rate);
  chip.render(out, rate);
  let rises = 0;
  for (let i = 1; i < out.length; i++) if (out[i] > out[i - 1]) rises++;
  assert.ok(Math.abs(rises - TICK_HZ / (2 * period)) <= 2, `${rises} cycles`);
  assert.ok(Math.max(...out) <= 1 / 3 + 1e-6);
});

test('silent volume gives silent samples; render gives the same samples on every run', () => {
  const quiet = new AyChip();
  const out = new Float32Array(100);
  quiet.render(out, 48000);
  assert.ok(out.every((v) => v === 0));
  const a = toneChip(100);
  const b = toneChip(100);
  const outA = new Float32Array(500);
  const outB = new Float32Array(500);
  a.render(outA, 44100);
  b.render(outB, 44100);
  assert.deepEqual(outA, outB);
});

test('reset silences the chip', () => {
  const chip = toneChip(10);
  chip.write(REG_NOISE, 7);
  chip.reset();
  assert.ok(chip.regs.every((v, i) => v === (i === REG_MIXER ? 0xff : 0)));
  assert.equal(chip.sample(), 0);
});
