// Passwords: the game's progress as 16 letters, and back (intent/zones/passwords.md). Ten bytes: six of state,
// two zero, two of checksum, each scrambled by a rotate and an XOR, written 5 bits to a letter.
import {
  Struct, PASS_TEXT, PASS_POS, PASS_SIZE, BUILD_LEVELS, BUILD_OPEN, BUILD_SALE, BUILD_ZONE, BUILD_BEATEN, FLEET_OWNED, HELD_FLAG,
} from './structs.js';
import { ZONES, BUILDINGS, TURRET_ARMOURED_ZONE } from './constants.js';
import { PASSWORD_KEY, ZONE_NEXT, ZONE_SHIP } from './tables.js';
import { NO_ZONE } from './buildings.js';
import { ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE, ACTION_MOTHERSHIP } from './input.js';

export const PASS_LETTERS = 16;
export const PASS_BYTES = 10;
export const CREDITS_MOST = 63; // hundreds of credits kept
const LEVEL_PAIRS = 18; // the building levels, 2 bits each

export class Password extends Struct {
  constructor(bytes = new Uint8Array(PASS_SIZE), base = 0) {
    super(bytes, base);
  }

  clear() {
    for (let offset = 0; offset < PASS_SIZE; offset++) this.set8(offset, 0);
  }
}

// Keeps the 16 letters of `text` as the latest password, in `held`.
export function holdPassword(text, held) {
  for (let i = 0; i < PASS_LETTERS; i++) held.set8(PASS_TEXT + i, text.u8(PASS_TEXT + i));
  held.set8(HELD_FLAG, 1);
}

// Clears `text` and, if a password is held, fills it with those letters: the title's typing screen starts with it.
export function recallPassword(held, text) {
  text.clear();
  if (held.u8(HELD_FLAG) === 0) return;
  for (let i = 0; i < PASS_LETTERS; i++) text.set8(PASS_TEXT + i, held.u8(PASS_TEXT + i));
}

// Credits (decimal digits, up to 6) in hundreds, at most CREDITS_MOST: no division, as the Z80 does it.
export function creditHundreds(credits) {
  const tens = (credits >> 12) & 15;
  const hundreds = ((credits >> 8) & 15) + (tens << 3) + (tens << 1); // thousands and hundreds, of 0-99
  if (credits >= 0x10000 || hundreds > CREDITS_MOST) return CREDITS_MOST;
  return hundreds;
}

// The two checksum bytes of the first eight.
function checksum(bytes) {
  let a = 0;
  let b = 0;
  for (let i = 0; i < 8; i++) {
    a = (a + bytes[i]) & 0xff;
    b = (b + a) & 0xff;
  }
  return [a, b];
}

// `bytes`: 10 bytes made by the caller. Fills in the checksum, scrambles, and writes 16 letters (0-31) to `text`.
function seal(bytes, text) {
  [bytes[8], bytes[9]] = checksum(bytes);
  let bits = 0;
  let count = 0;
  let letter = 0;
  for (let i = 0; i < PASS_BYTES; i++) {
    const rotated = ((bytes[i] << 3) | (bytes[i] >> 5)) & 0xff;
    bits = (bits << 8) | (rotated ^ PASSWORD_KEY[i]);
    count += 8;
    while (count >= 5) {
      count -= 5;
      text.set8(PASS_TEXT + letter++, (bits >> count) & 31);
    }
    bits &= 0xff; // only the bits not yet written
  }
}

// Writes the password for this game into `text` (a Password): letters 0-31.
export function encodePassword(text, buildings, fleet, credits) {
  const bytes = new Uint8Array(PASS_BYTES);
  for (let pair = 0; pair < LEVEL_PAIRS; pair++) {
    bytes[pair >> 2] |= buildings.u8(BUILD_LEVELS + pair) << ((pair & 3) << 1);
  }
  const owned = fleet.u8(FLEET_OWNED) >> 1; // the Scout is always owned
  const zone = buildings.u8(BUILD_ZONE);
  const hundreds = creditHundreds(credits);
  bytes[4] |= (owned << 4) | ((zone & 1) << 7);
  bytes[5] = (zone >> 1) | (hundreds << 2);
  seal(bytes, text);
}

// Unscrambles the letters into 10 bytes.
function unseal(text, bytes) {
  let bits = 0;
  let count = 0;
  let at = 0;
  for (let letter = 0; letter < PASS_LETTERS; letter++) {
    bits = (bits << 5) | text.u8(PASS_TEXT + letter);
    count += 5;
    if (count >= 8) {
      count -= 8;
      const scrambled = ((bits >> count) & 0xff) ^ PASSWORD_KEY[at];
      bytes[at++] = ((scrambled >> 3) | (scrambled << 5)) & 0xff;
      bits &= 0xff;
    }
  }
}

// Reads the letters in `text`. If they are a good password, puts the levels, zones open, ships on sale and
// owned, the zone and the credits into the game (a new one: call after `start`) and returns true. Otherwise
// changes nothing and returns false.
export function decodePassword(text, buildings, fleet, stats) {
  const bytes = new Uint8Array(PASS_BYTES);
  unseal(text, bytes);
  const [a, b] = checksum(bytes);
  if (bytes[8] !== a || bytes[9] !== b || bytes[6] !== 0 || bytes[7] !== 0) return false;
  const zone = (bytes[4] >> 7) | ((bytes[5] & 3) << 1);
  const owned = (bytes[4] >> 4) & 7;
  if (zone >= ZONES) return false;
  // What the buildings say is open and on sale.
  let open = 1;
  let sale = 0;
  for (let z = 0; z < ZONES; z++) {
    let complete = true;
    for (let building = 0; building < BUILDINGS; building++) {
      const pair = (z << 1) + z + building;
      if (((bytes[pair >> 2] >> ((pair & 3) << 1)) & 3) < 3) complete = false;
    }
    if (!complete) continue;
    if (ZONE_NEXT[z] !== NO_ZONE) open |= 1 << ZONE_NEXT[z];
    sale |= ZONE_SHIP[z];
  }
  if (!((open >> zone) & 1) || (owned << 1) & ~sale) return false;
  for (let pair = 0; pair < LEVEL_PAIRS; pair++) {
    buildings.set8(BUILD_LEVELS + pair, (bytes[pair >> 2] >> ((pair & 3) << 1)) & 3);
  }
  // A building in a zone with armoured turrets shows that a level was finished there.
  let beaten = 0;
  for (let z = TURRET_ARMOURED_ZONE; z < ZONES; z++) {
    for (let building = 0; building < BUILDINGS; building++) {
      if (buildings.u8(BUILD_LEVELS + (z << 1) + z + building) !== 0) beaten |= 1 << z;
    }
  }
  buildings.set8(BUILD_BEATEN, beaten);
  buildings.set8(BUILD_OPEN, open);
  buildings.set8(BUILD_SALE, sale);
  buildings.set8(BUILD_ZONE, zone);
  fleet.set8(FLEET_OWNED, 1 | (owned << 1));
  stats.credits = hundredsToDigits(bytes[5] >> 2);
  return true;
}

// Hundreds of credits (0-63) as decimal digits, without dividing: take off tens.
function hundredsToDigits(hundreds) {
  let tens = 0;
  let rest = hundreds;
  while (rest >= 10) { // at most 6 times
    rest -= 10;
    tens++;
  }
  return (tens << 12) | (rest << 8);
}

// The entry: the letters on the title screen. Returns 1 when Space was pressed on a full try, 2 if the player
// gave up (M), otherwise 0. The caller does the trying.
export function updateEntry(text, input) {
  let pos = text.u8(PASS_POS);
  if (input.wasPressed(ACTION_UP)) text.set8(PASS_TEXT + pos, (text.u8(PASS_TEXT + pos) + 1) & 31);
  if (input.wasPressed(ACTION_DOWN)) text.set8(PASS_TEXT + pos, (text.u8(PASS_TEXT + pos) - 1) & 31);
  if (input.wasPressed(ACTION_RIGHT) && pos < PASS_LETTERS - 1) pos++;
  if (input.wasPressed(ACTION_LEFT) && pos > 0) pos--;
  text.set8(PASS_POS, pos);
  if (input.wasPressed(ACTION_MOTHERSHIP)) return 2;
  return input.wasPressed(ACTION_FIRE) ? 1 : 0;
}
