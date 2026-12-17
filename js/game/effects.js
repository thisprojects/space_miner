// The sound effects player. Game code asks for an effect by number; each update this turns
// the effects now playing into the values for the AY chip's registers 0-10, which the
// platform then writes to the chip. Nothing here makes a sound.
//
// Three channels play one effect each, on AY channels A, B and C. An effect is one row of a
// table (FX_* in structs.js): a tone that slides, a volume that fades, and some noise.
import {
  Struct, SND_CHANNELS, SND_REGS, SND_SIZE, CHAN_EFFECT, CHAN_LEFT, CHAN_PERIOD, CHAN_VOLUME,
  CHAN_FADE, CHAN_SIZE, FX_PRIORITY, FX_LENGTH, FX_PERIOD, FX_SLOPE, FX_VOLUME, FX_FADE,
  FX_NOISE, FX_OCTAVE, FX_GAPS, FX_ECHO, FX_NOISE_PERIOD,
} from './structs.js';
import { SOUND_CHANNELS } from './constants.js';

const TONE_OFF = 0x01; // in the flags of one channel: the mixer's bit for tone...
const NOISE_OFF = 0x08; // ...and for noise, which sit three places apart in the mixer
const MIXER_PORT_BITS = 0xc0; // the two top bits are always set, as on the Spectrum
const PERIOD_MASK = 0x0fff; // a tone period has 12 bits

// A byte of the effect `id` in `table`. An effect is 8 bytes (FX_SIZE), so no multiply.
const entry = (id) => id << 3;


export class Effects extends Struct {
  constructor(bytes = new Uint8Array(SND_SIZE), base = 0) {
    super(bytes, base);
  }

  // Every channel free and the chip silent.
  reset() {
    for (let i = 0; i < SND_SIZE; i++) this.set8(i, 0);
    this.set8(SND_REGS + 7, 0xff); // the mixer: all tone and noise off
  }

  // The AY registers 0-10, to write to the chip.
  get regs() {
    return this.bytes.subarray(this.base + SND_REGS, this.base + SND_REGS + 11);
  }

  // Starts effect `id` of `table`. It is ignored if that effect is already playing. It takes
  // a free channel, or the channel playing the lowest priority if that is lower than its own,
  // and is dropped otherwise. Returns true if it started.
  request(table, id) {
    const wanted = id + 1;
    const priority = table[entry(id) + FX_PRIORITY];
    let base = SND_CHANNELS;
    let pick = -1;
    let lowest = 255;
    for (let channel = 0; channel < SOUND_CHANNELS; channel++) {
      const playing = this.u8(base + CHAN_EFFECT);
      if (playing === wanted) return false;
      const rank = playing === 0 ? 0 : table[entry(playing - 1) + FX_PRIORITY];
      if (rank < lowest) {
        lowest = rank;
        pick = base;
      }
      base += CHAN_SIZE;
    }
    if (pick < 0 || lowest >= priority) return false;
    const at = entry(id);
    this.set8(pick + CHAN_EFFECT, wanted);
    this.set8(pick + CHAN_LEFT, table[at + FX_LENGTH]);
    this.set8(pick + CHAN_PERIOD, table[at + FX_PERIOD]);
    this.set8(pick + CHAN_PERIOD + 1, table[at + FX_PERIOD + 1]);
    this.set8(pick + CHAN_VOLUME, table[at + FX_VOLUME]);
    this.set8(pick + CHAN_FADE, table[at + FX_FADE]);
    return true;
  }

  // One update: sets the registers from the channels as they are, then moves each effect on.
  // The noise has one period for all three channels; the last channel with noise sets it, and
  // it keeps its value when none has any.
  update(table) {
    let toneReg = SND_REGS;
    let volumeReg = SND_REGS + 8;
    let base = SND_CHANNELS;
    let mixer = 0;
    let noise = 0;
    for (let channel = 0; channel < SOUND_CHANNELS; channel++) {
      let flags = TONE_OFF | NOISE_OFF;
      const playing = this.u8(base + CHAN_EFFECT);
      if (playing === 0) {
        this.set8(volumeReg, 0);
      } else {
        const at = entry(playing - 1);
        const shape = table[at + FX_NOISE];
        const noisePeriod = shape & FX_NOISE_PERIOD;
        const updatesLeft = this.u8(base + CHAN_LEFT);
        const high = (shape & FX_OCTAVE) !== 0 && ((updatesLeft - 1) & 4) !== 0;
        const gap = (shape & FX_GAPS) !== 0 && (updatesLeft & 1) === 0;
        const period = this.u16(base + CHAN_PERIOD);
        this.set16(toneReg, high ? period >> 1 : period);
        let volume = gap ? 0 : this.u8(base + CHAN_VOLUME);
        if ((shape & FX_ECHO) !== 0) {
          // Each run of 4 updates starts at full volume and drops 2 a step: an echo of the pluck.
          const dip = (3 - ((updatesLeft - 1) & 3)) << 1;
          volume = volume > dip ? volume - dip : 0;
        }
        this.set8(volumeReg, volume);
        if ((table[at + FX_PERIOD] | table[at + FX_PERIOD + 1]) !== 0) {
          flags &= ~TONE_OFF;
          const slope = (table[at + FX_SLOPE] << 24) >> 24;
          this.set16(base + CHAN_PERIOD, (period + slope) & PERIOD_MASK);
        }
        if (noisePeriod !== 0) {
          flags &= ~NOISE_OFF;
          noise = noisePeriod;
        }
        const fade = table[at + FX_FADE];
        if (fade !== 0) {
          const left = (this.u8(base + CHAN_FADE) - 1) & 0xff;
          this.set8(base + CHAN_FADE, left);
          if (left === 0) {
            this.set8(base + CHAN_FADE, fade);
            const volume = this.u8(base + CHAN_VOLUME);
            if (volume !== 0) this.set8(base + CHAN_VOLUME, volume - 1);
          }
        }
        const remaining = (this.u8(base + CHAN_LEFT) - 1) & 0xff;
        this.set8(base + CHAN_LEFT, remaining);
        if (remaining === 0) this.set8(base + CHAN_EFFECT, 0);
      }
      mixer |= flags << channel;
      toneReg += 2;
      volumeReg += 1;
      base += CHAN_SIZE;
    }
    if (noise !== 0) this.set8(SND_REGS + 6, noise);
    this.set8(SND_REGS + 7, mixer | MIXER_PORT_BITS);
  }
}
