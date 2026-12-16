// The title music player. It is ticked once a PAL frame (50 Hz) and leaves in its record the
// values for AY registers 0-10, which the platform writes to the chip. The tune is one run of
// bytes, packed by tools/music.js (TUNE_* in constants.js).
import {
  Struct, MUS_ON, MUS_TICK, MUS_ORDER, MUS_ROWS, MUS_CHANNELS, MUS_REGS, MUS_SIZE, MUSC_AT,
  MUSC_WAIT, MUSC_INSTRUMENT, MUSC_VOLUME, MUSC_STEP, MUSC_ACTIVE, MUSC_NEXT_VOLUME, MUSC_SIZE,
} from './structs.js';
import {
  TUNE_ORDER, TUNE_INSTRUMENTS, TUNE_PERIODS, TUNE_PATTERNS, TUNE_NOTE_OFF, TUNE_WAIT,
  TUNE_INSTRUMENT, TUNE_VOLUME, SOUND_CHANNELS, AY_REG_COUNT,
} from './constants.js';

const ENVELOPE = 255; // a volume that follows the instrument's envelope
const MIXER_TONES = 0xf8; // every noise off, and the two top bits set

const word = (tune, at) => tune[at] | (tune[at + 1] << 8);

export class Music extends Struct {
  constructor(bytes = new Uint8Array(MUS_SIZE), base = 0) {
    super(bytes, base);
  }

  get regs() {
    return this.bytes.subarray(this.base + MUS_REGS, this.base + MUS_REGS + AY_REG_COUNT);
  }

  // The next tick starts the tune again from the beginning.
  stop() {
    this.set8(MUS_ON, 0);
  }

  // One frame.
  tick(tune) {
    if (this.u8(MUS_ON) === 0) this.start(tune);
    if (this.u8(MUS_TICK) === 0) {
      this.row(tune);
      this.set8(MUS_TICK, tune[0]);
    }
    this.set8(MUS_TICK, this.u8(MUS_TICK) - 1);
    this.volumes(tune);
  }

  start(tune) {
    for (let i = 0; i < MUS_SIZE; i++) this.set8(i, 0);
    this.set8(MUS_ON, 1);
    this.set8(MUS_REGS + 7, 0xff);
    let channel = MUS_CHANNELS;
    for (let c = 0; c < SOUND_CHANNELS; c++) {
      this.set8(channel + MUSC_NEXT_VOLUME, ENVELOPE);
      channel += MUSC_SIZE;
    }
    this.load(tune);
  }

  // Points the channels at the pattern now in the order.
  load(tune) {
    const id = tune[word(tune, TUNE_ORDER) + this.u8(MUS_ORDER)];
    const at = word(tune, TUNE_PATTERNS) + (id << 3) - id; // 7 bytes each
    this.set8(MUS_ROWS, tune[at]);
    let channel = MUS_CHANNELS;
    let entry = at + 1;
    for (let c = 0; c < SOUND_CHANNELS; c++) {
      this.set16(channel + MUSC_AT, word(tune, entry));
      this.set8(channel + MUSC_WAIT, 0);
      channel += MUSC_SIZE;
      entry += 2;
    }
  }

  row(tune) {
    let channel = MUS_CHANNELS;
    let toneReg = MUS_REGS;
    for (let c = 0; c < SOUND_CHANNELS; c++) {
      this.readRow(tune, channel, toneReg);
      channel += MUSC_SIZE;
      toneReg += 2;
    }
    this.set8(MUS_ROWS, this.u8(MUS_ROWS) - 1);
    if (this.u8(MUS_ROWS) !== 0) return;
    const next = this.u8(MUS_ORDER) + 1;
    this.set8(MUS_ORDER, next === tune[1] ? 0 : next);
    this.load(tune);
  }

  // One row of one channel: instrument and volume bytes, up to a note, a note off or a wait.
  readRow(tune, channel, toneReg) {
    const waiting = this.u8(channel + MUSC_WAIT);
    if (waiting !== 0) {
      this.set8(channel + MUSC_WAIT, waiting - 1);
      return;
    }
    let at = this.u16(channel + MUSC_AT);
    let code = tune[at++];
    while (code >= TUNE_INSTRUMENT) { // at most an instrument and a volume
      if (code >= TUNE_VOLUME) this.set8(channel + MUSC_NEXT_VOLUME, code & 15);
      else this.set8(channel + MUSC_INSTRUMENT, code & 15);
      code = tune[at++];
    }
    this.set16(channel + MUSC_AT, at);
    if (code >= TUNE_WAIT) {
      this.set8(channel + MUSC_WAIT, (code & 63) - 1);
    } else if (code === TUNE_NOTE_OFF) {
      this.set8(channel + MUSC_ACTIVE, 0);
    } else {
      this.set8(channel + MUSC_ACTIVE, 1);
      this.set8(channel + MUSC_VOLUME, this.u8(channel + MUSC_NEXT_VOLUME));
      this.set8(channel + MUSC_NEXT_VOLUME, ENVELOPE);
      this.set8(channel + MUSC_STEP, 0);
      this.set16(toneReg, word(tune, word(tune, TUNE_PERIODS) + (code << 1)));
    }
  }

  // Sets the volume registers and the mixer, and moves the envelopes on.
  volumes(tune) {
    let channel = MUS_CHANNELS;
    let mixer = MIXER_TONES;
    let bit = 1;
    for (let c = 0; c < SOUND_CHANNELS; c++) {
      let volume = 0;
      if (this.u8(channel + MUSC_ACTIVE) === 0) {
        mixer |= bit;
      } else {
        volume = this.u8(channel + MUSC_VOLUME);
        if (volume === ENVELOPE) {
          const id = this.u8(channel + MUSC_INSTRUMENT);
          const at = word(tune, TUNE_INSTRUMENTS) + (id << 4) + id; // 17 bytes each
          const step = this.u8(channel + MUSC_STEP);
          volume = tune[at + 1 + step];
          this.set8(channel + MUSC_STEP, step === 15 ? tune[at] : step + 1);
        }
      }
      this.set8(MUS_REGS + 8 + c, volume);
      channel += MUSC_SIZE;
      bit <<= 1;
    }
    this.set8(MUS_REGS + 7, mixer);
  }
}
