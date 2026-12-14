// Records are views onto a byte array. Offsets become EQUs in z80/game/structs.asm.
// 16-bit values are stored low byte first, as on the Z80 and 6502.

export const REC_FLAGS = 0; // the first byte of every pooled record
export const FLAG_ACTIVE = 0x01;

// The ship
export const SHIP_FLAGS = REC_FLAGS; // bit 0: active, bit 1: thrusting
export const SHIP_X = 1; // 8.8 fixed, low byte first
export const SHIP_Y = 3; // 8.8 fixed, 0 to just under PLAYFIELD_HEIGHT
export const SHIP_DX = 5; // signed 8.8
export const SHIP_DY = 7; // signed 8.8
export const SHIP_ANGLE = 9; // 0-31
export const SHIP_SIZE = 16;
export const FLAG_THRUSTING = 0x02;

export class Struct {
  constructor(bytes, base) {
    this.bytes = bytes;
    this.base = base;
  }

  u8(offset) {
    return this.bytes[this.base + offset];
  }

  s8(offset) {
    return (this.u8(offset) << 24) >> 24;
  }

  u16(offset) {
    return this.u8(offset) | (this.u8(offset + 1) << 8);
  }

  s16(offset) {
    return (this.u16(offset) << 16) >> 16;
  }

  // Writes wrap, so signed and unsigned values use the same routine.
  set8(offset, value) {
    this.bytes[this.base + offset] = value;
  }

  set16(offset, value) {
    this.set8(offset, value);
    this.set8(offset + 1, value >> 8);
  }

  get active() {
    return (this.u8(REC_FLAGS) & FLAG_ACTIVE) !== 0;
  }
}
