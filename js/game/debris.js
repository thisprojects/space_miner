// Pieces thrown off the ship when it hits something. For show only. There is one set: a
// collision cannot follow another sooner than it lasts.
import {
  Struct, DEBRIS_FLAGS, DEBRIS_X, DEBRIS_Y, DEBRIS_AGE, DEBRIS_SIZE, FLAG_ACTIVE,
} from './structs.js';
import { DEBRIS_UPDATES } from './constants.js';

export class Debris extends Struct {
  constructor(bytes = new Uint8Array(DEBRIS_SIZE), base = 0) {
    super(bytes, base);
  }

  get x() {
    return this.u8(DEBRIS_X);
  }

  get y() {
    return this.u8(DEBRIS_Y);
  }

  get age() {
    return this.u8(DEBRIS_AGE);
  }

  start(x, y) {
    this.set8(DEBRIS_FLAGS, FLAG_ACTIVE);
    this.set8(DEBRIS_X, x);
    this.set8(DEBRIS_Y, y);
    this.set8(DEBRIS_AGE, 0);
  }

  clear() {
    this.set8(DEBRIS_FLAGS, 0);
  }

  update() {
    if (!this.active) return;
    const age = this.age + 1;
    if (age === DEBRIS_UPDATES) this.clear();
    else this.set8(DEBRIS_AGE, age);
  }
}
