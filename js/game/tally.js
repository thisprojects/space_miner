// The ore countdown shown after a return: each type in turn, a piece at a time, counts down as
// its credits count up. The delivery has already been paid in full (mothership.js); this only
// shows it, from its own copy of the counts, so skipping it changes nothing.
import {
  Struct, TALLY_COUNTS, TALLY_CREDITS, TALLY_TOTAL, TALLY_BONUS, TALLY_DUE, TALLY_TYPE,
  TALLY_TIMER, TALLY_LOT, TALLY_DONE, TALLY_SIZE, CARGO_COUNTS, CARGO_SIZE,
} from './structs.js';
import {
  CREDITS_PER_ORE, MISSION_BONUS, TALLY_STEP, TALLY_PAUSE,
} from './constants.js';
import { ORE_TYPES } from './tables.js';
import { addDigits, subtractDigits } from './bcd.js';
import { ACTION_FIRE } from './input.js';

export class Tally extends Struct {
  constructor(bytes = new Uint8Array(TALLY_SIZE), base = 0) {
    super(bytes, base);
  }

  // Pieces still to count, as decimal digits.
  count(type) {
    return this.u16(TALLY_COUNTS + (type << 1));
  }

  // 3 bytes of decimal digits at `offset`.
  digits(offset) {
    return this.u16(offset) | (this.u8(offset + 2) << 16);
  }

  // The credits counted for a type: 3 bytes each.
  credits(type) {
    return this.digits(TALLY_CREDITS + (type << 1) + type);
  }

  get total() {
    return this.digits(TALLY_TOTAL);
  }

  get bonus() {
    return this.digits(TALLY_BONUS);
  }

  get done() {
    return this.u8(TALLY_DONE) !== 0;
  }

  addTo(offset, amount) {
    const sum = addDigits(this.digits(offset), amount);
    this.set16(offset, sum);
    this.set8(offset + 2, sum >> 16);
  }
}

// Takes a copy of what is aboard. Call before the delivery empties the hold. Returns false if
// there is nothing to count.
export function startTally(tally, cargo) {
  for (let offset = 0; offset < TALLY_SIZE; offset++) tally.set8(offset, 0);
  let any = 0;
  for (let offset = 0; offset < CARGO_SIZE; offset++) {
    const byte = cargo.u8(CARGO_COUNTS + offset);
    tally.set8(TALLY_COUNTS + offset, byte);
    any |= byte;
  }
  tally.set8(TALLY_TIMER, TALLY_PAUSE);
  return any !== 0;
}

// The mission bonus was paid: it is counted last, in one lot.
export function tallyBonus(tally) {
  tally.set8(TALLY_DUE, 1);
}

// The first type with pieces left, or ORE_TYPES if none has any.
function nextType(tally) {
  let type = tally.u8(TALLY_TYPE);
  while (type < ORE_TYPES && tally.count(type) === 0) type++;
  tally.set8(TALLY_TYPE, type);
  return type;
}

// Counts one lot: a piece, or after the last piece the bonus. Marks the tally done when nothing
// is left.
function countLot(tally, pay) {
  let type = nextType(tally);
  if (type < ORE_TYPES) {
    tally.set16(TALLY_COUNTS + (type << 1), subtractDigits(tally.count(type), 1));
    for (let times = 0; times < pay; times++) {
      tally.addTo(TALLY_CREDITS + (type << 1) + type, CREDITS_PER_ORE);
      tally.addTo(TALLY_TOTAL, CREDITS_PER_ORE);
    }
    const last = tally.count(type) === 0;
    tally.set8(TALLY_TIMER, last ? TALLY_PAUSE : TALLY_STEP);
    if (last) type = nextType(tally);
  } else if (tally.u8(TALLY_DUE)) {
    tally.addTo(TALLY_BONUS, MISSION_BONUS);
    tally.addTo(TALLY_TOTAL, MISSION_BONUS);
    tally.set8(TALLY_DUE, 0);
  }
  if (type === ORE_TYPES && !tally.u8(TALLY_DUE)) tally.set8(TALLY_DONE, 1);
}

// One update. Space during the count jumps to the final figures; Space after it returns true,
// to move on. TALLY_LOT is set on the updates that count a lot, for its beep.
export function updateTally(tally, input, pay = 1) {
  tally.set8(TALLY_LOT, 0);
  if (tally.done) return input.wasPressed(ACTION_FIRE);
  if (input.wasPressed(ACTION_FIRE)) {
    // At most 9999 pieces of each type, and the bonus, as the delivery itself.
    while (!tally.done) countLot(tally, pay);
    return false;
  }
  const left = tally.u8(TALLY_TIMER) - 1;
  tally.set8(TALLY_TIMER, left);
  if (left === 0) {
    countLot(tally, pay);
    tally.set8(TALLY_LOT, 1);
  }
  return false;
}
