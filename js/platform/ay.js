// Browser only: the AY-3-8912 sound chip, as fitted to the Spectrum 128.
// It is driven by register writes alone, the same values the Z80 sends to ports 0xFFFD and
// 0xBFFD, so the game and the music never know it is an emulation. Audio output is allowed
// to use floating point (intent/sound/ay-chip.md); the registers and generators are integers.

export const AY_CLOCK = 1773400; // Hz, the Spectrum 128's chip clock
// The tone counters tick at clock / 8 and flip the output each time they reach the period,
// which gives the datasheet's tone frequency of clock / (16 * period). The noise and envelope
// counters tick at half that rate (clock / 16), giving clock / (16 * period) for noise
// and one envelope step in every clock / (16 * period).
export const TICK_HZ = AY_CLOCK / 8;

export const REG_TONE_A = 0; // fine, then coarse (4 bits); channels B and C follow at 2 and 4
export const REG_NOISE = 6; // 5 bits
export const REG_MIXER = 7; // bit n: tone n off, bit n + 3: noise n off (0 turns it on)
export const REG_VOLUME_A = 8; // 4 bits, and bit 4 to use the envelope; B and C follow
export const REG_ENV_FINE = 11;
export const REG_ENV_COARSE = 12;
export const REG_ENV_SHAPE = 13; // 4 bits: continue 8, attack 4, alternate 2, hold 1
export const REG_COUNT = 14;

// The chip's 16 volume steps are about 3 dB apart, giving a full level of 1.
export const VOLUME_LEVELS = [
  0, 0.0050, 0.0071, 0.0100, 0.0141, 0.0200, 0.0283, 0.0400,
  0.0566, 0.0800, 0.1131, 0.1600, 0.2263, 0.3200, 0.4525, 0.6400,
].map((v) => v / 0.64);

const NOISE_START = 1;
export const NOISE_PERIOD_LENGTH = 131071; // a 17-bit shift register that never reaches 0

export class AyChip {
  constructor() {
    this.regs = new Uint8Array(REG_COUNT);
    this.tonePeriod = [1, 1, 1];
    this.toneCount = [0, 0, 0];
    this.toneOut = [0, 0, 0];
    this.noiseCount = 0;
    this.noiseShift = NOISE_START;
    this.envCount = 0; // ticks towards the next envelope step
    this.slow = 0; // alternates, so noise and the envelope run at half the tone rate
    this.envStep = 0;
    this.envAttack = false;
    this.envHold = true; // an envelope that has finished stays where it is
    this.envLevel = 0;
    this.sampleCount = 0; // fractional ticks owed to the next output sample
    this.reset();
  }

  reset() {
    this.regs.fill(0);
    this.regs[REG_MIXER] = 0xff; // everything off
    this.tonePeriod = [1, 1, 1];
    this.toneCount = [0, 0, 0];
    this.toneOut = [0, 0, 0];
    this.noiseCount = 0;
    this.noiseShift = NOISE_START;
    this.envCount = 0;
    this.slow = 0;
    this.envStep = 0;
    this.envAttack = false;
    this.envHold = true;
    this.envLevel = 0;
    this.sampleCount = 0;
  }

  write(reg, value) {
    if (reg >= REG_COUNT) return;
    let v = value & 0xff;
    if (reg < 6) v &= reg & 1 ? 0x0f : 0xff; // coarse tone: 4 bits
    else if (reg === REG_NOISE) v &= 0x1f;
    else if (reg >= REG_VOLUME_A && reg <= REG_VOLUME_A + 2) v &= 0x1f;
    else if (reg === REG_ENV_SHAPE) v &= 0x0f;
    this.regs[reg] = v;
    if (reg < 6) {
      const ch = reg >> 1;
      // Period 0 behaves as 1.
      this.tonePeriod[ch] = (this.regs[ch * 2] | (this.regs[ch * 2 + 1] << 8)) || 1;
    } else if (reg === REG_ENV_SHAPE) {
      this.restartEnvelope();
    }
  }

  restartEnvelope() {
    const shape = this.regs[REG_ENV_SHAPE];
    this.envAttack = (shape & 4) !== 0;
    this.envStep = 0;
    this.envCount = 0;
    this.envHold = false;
    this.envLevel = this.envAttack ? 0 : 15;
  }

  envelopePeriod() {
    return (this.regs[REG_ENV_FINE] | (this.regs[REG_ENV_COARSE] << 8)) || 1;
  }

  // One envelope step: a run of 16 levels, then whatever the shape does at its end.
  stepEnvelope() {
    if (this.envHold) return;
    this.envStep += 1;
    if (this.envStep < 16) {
      this.envLevel = this.envAttack ? this.envStep : 15 - this.envStep;
      return;
    }
    const shape = this.regs[REG_ENV_SHAPE];
    if (!(shape & 8)) { // one run, then silent
      this.envLevel = 0;
      this.envHold = true;
      return;
    }
    if (shape & 2) this.envAttack = !this.envAttack;
    if (shape & 1) {
      this.envLevel = this.envAttack ? 15 : 0;
      this.envHold = true;
      return;
    }
    this.envStep = 0;
    this.envLevel = this.envAttack ? 0 : 15;
  }

  // Advances the chip by one tick (8 clocks).
  tick() {
    for (let ch = 0; ch < 3; ch++) {
      this.toneCount[ch] += 1;
      if (this.toneCount[ch] >= this.tonePeriod[ch]) {
        this.toneCount[ch] = 0;
        this.toneOut[ch] ^= 1;
      }
    }
    this.slow ^= 1;
    if (this.slow) return; // noise and the envelope move on every second tick
    this.noiseCount += 1;
    if (this.noiseCount >= (this.regs[REG_NOISE] || 1)) {
      this.noiseCount = 0;
      const s = this.noiseShift;
      this.noiseShift = (s >> 1) | (((s ^ (s >> 3)) & 1) << 16);
    }
    this.envCount += 1;
    if (this.envCount >= this.envelopePeriod()) {
      this.envCount = 0;
      this.stepEnvelope();
    }
  }

  noiseOut() {
    return this.noiseShift & 1;
  }

  // The volume level (0-15) channel `ch` is giving now, 0 while gated off.
  level(ch) {
    const mixer = this.regs[REG_MIXER];
    const tone = (mixer >> ch) & 1 ? 1 : this.toneOut[ch];
    const noise = (mixer >> (ch + 3)) & 1 ? 1 : this.noiseOut();
    if (!(tone & noise)) return 0;
    const v = this.regs[REG_VOLUME_A + ch];
    return v & 0x10 ? this.envLevel : v & 0x0f;
  }

  sample() {
    return (VOLUME_LEVELS[this.level(0)] + VOLUME_LEVELS[this.level(1)]
      + VOLUME_LEVELS[this.level(2)]) / 3;
  }

  // Fills `out` with samples at `sampleRate`, running the chip as many ticks as that takes.
  render(out, sampleRate) {
    const ticksPerSample = TICK_HZ / sampleRate;
    for (let i = 0; i < out.length; i++) {
      this.sampleCount += ticksPerSample;
      while (this.sampleCount >= 1) {
        this.sampleCount -= 1;
        this.tick();
      }
      out[i] = this.sample();
    }
  }
}
