// 16-bit xorshift (shifts 7, 9, 8). Period 65535: every value except zero.
// The same steps in Z80 give the same sequence.
import { Struct } from './structs.js';

export const RND_STATE = 0; // 16 bits
export const RND_SIZE = 2;

export class Random extends Struct {
  constructor(bytes = new Uint8Array(RND_SIZE), base = 0) {
    super(bytes, base);
    this.seed(1);
  }

  // A zero state would never change, so it is replaced by 1.
  seed(value) {
    this.set16(RND_STATE, (value & 0xffff) || 1);
  }

  // Returns 1-65535.
  next16() {
    let x = this.u16(RND_STATE);
    x = (x ^ (x << 7)) & 0xffff;
    x ^= x >> 9;
    x = (x ^ (x << 8)) & 0xffff;
    this.set16(RND_STATE, x);
    return x;
  }
}
