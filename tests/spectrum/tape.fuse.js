// Runs in Fuse: npm run test:spectrum
// Loads the real tape, which the other Fuse tests do not: they build their own programs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  build, tape, SLOW_START, CODE_START, HIGH_START,
} from '../../tools/build-spectrum.js';
import { runTape, fuseMissing } from '../../tools/fuse/harness.js';
import { FONT, FONT_FIRST } from '../../js/platform/font.js';
import { SHIP_OUTLINES, SHIP_TYPE_TABLE } from '../../js/game/tables.js';

const skip = fuseMissing;

// The countdown, one update from its end.
const lastUpdateOfReturn = `ld a, STATE_RETURNING
    ld (state), a
    ld a, 1
    ld (stats + STATS_COUNTDOWN), a
    ld a, UPDATE_HZ - 1
    ld (state + STATE_TICKS), a`;

// Builds the tape, with `code` added to run once after start-up. `options` are build's: the bank files.
function patched(folder, code, options) {
  const { slow, high } = build(folder, options);
  const image = readFileSync(join(folder, 'space_miner.bin'));
  const symbols = readFileSync(join(folder, 'space_miner.sym'), 'utf8');
  const symbol = (name) => parseInt(symbols.match(new RegExp(`^${name}\\s+EQU\\s+([0-9A-F]+)H`, 'm'))[1], 16);
  const blocks = {
    slow: image.subarray(0, slow),
    fast: image.subarray(CODE_START - SLOW_START, symbol('FAST_END') - SLOW_START),
    high: image.subarray(HIGH_START - SLOW_START, HIGH_START - SLOW_START + high),
  };
  // Assembled where it will run: at the end of the slow block, with the game's symbols.
  const at = SLOW_START + slow;
  const equs = symbols.split('\n').filter((line) => /^[A-Za-z_]\w*\s+EQU/.test(line));
  writeFileSync(join(folder, 'patch.asm'),
    `${equs.join('\n')}\n        ORG ${at}\n${code}\n        jp frame\n`);
  execFileSync('pasmo', ['--bin', 'patch.asm', 'patch.bin'], { cwd: folder, stdio: 'pipe' });
  const added = Buffer.concat([blocks.slow, readFileSync(join(folder, 'patch.bin'))]);
  // Start-up ends with `jp frame`: send it to the added code instead.
  const jump = added.indexOf(Buffer.from([0xc3, CODE_START & 0xff, CODE_START >> 8]));
  assert.ok(jump >= 0 && jump < 64, 'the jump at the end of start-up');
  added.writeUInt16LE(at, jump + 1);
  const path = join(folder, 'patched.tap');
  const banks = {};
  for (const bank of [0, 4, 6]) {
    if (existsSync(join(folder, `bank${bank}.bin`))) banks[bank] = readFileSync(join(folder, `bank${bank}.bin`));
  }
  writeFileSync(path, tape(added, blocks.fast, blocks.high, symbol('start'), banks));
  return path;
}

// Loads the tape with `code` added, and waits for `seen(ink)` to be true of the screen.
async function played(code, seen, options) {
  const folder = mkdtempSync(join(tmpdir(), 'space-miner-tape-'));
  try {
    assert.ok(await runTape(patched(folder, code, options), (ink) => (seen(ink) ? true : null)));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// Whether `text` is on the screen at a cell, in white on black: lit where the font is set.
// How many pixels are set in the box at x, y of this width and height.
function inkAround(ink, x, y, width, height) {
  let count = 0;
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) if (!ink(column, row)) count++;
  }
  return count;
}

function shows(ink, column, row, text) {
  return [...text].every((char, i) => {
    for (let line = 0; line < 8; line++) {
      const want = FONT[(char.charCodeAt(0) - FONT_FIRST) * 8 + line];
      for (let bit = 0; bit < 8; bit++) {
        const lit = !ink((column + i) * 8 + bit, row * 8 + line);
        if (lit !== ((want & (0x80 >> bit)) !== 0)) return false;
      }
    }
    return true;
  });
}

// The words and the code that draws them are in the slow block, and the drawing routines in
// the fast one, so the title shows only if both loaded where they should.
test('the tape loads both blocks and shows the title', { skip }, async () => {
  await played('', (ink) => (
    shows(ink, 10, 6, 'SPACE MINER') && shows(ink, 10, 10, 'NEW GAME') && shows(ink, 10, 12, 'PASSWORD')));
});

// The ships' tables are in the high block, in bank 7 above screen B, which the loader pages in
// for the third block. The patch compares the end of each table with what JavaScript has, and
// shows the zone map only if all of it matches.
test('the tape loads the high block, with the ships tables in it', { skip }, async () => {
  const check = (label, table, bytes) => bytes.map((byte, i) => `
    ld a, (${label} + ${table.length - bytes.length + i})
    cp ${byte & 0xff}
    jp nz, wrong`).join('');
  await played(`${check('SHIP_OUTLINES', SHIP_OUTLINES, [...SHIP_OUTLINES.slice(-8)])}
    ${check('SHIP_TYPE_TABLE', SHIP_TYPE_TABLE, [...SHIP_TYPE_TABLE.slice(-8)])}
    ld a, STATE_MAP
    ld (state), a
wrong:`, (ink) => shows(ink, 9, 1, 'CHOOSE A ZONE'));
});

// Banks 0, 4 and 6 each get a block of their own (intent/spectrum/bank-loader.md), loaded at 0xC000
// while the bank is paged in. The patch pages each in, compares what is at 0xC000 with the bytes the
// bank was given, and puts bank 7 back; the zone map shows only if all three match and bank 7 is
// back (the map is drawn into screen B, which is in bank 7), and the ships' tables, in the high
// block, are still as JavaScript has them.
test('the tape loads a block into each of banks 0, 4 and 6, and bank 7 is back', { skip }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'space-miner-banks-'));
  try {
    mkdirSync(join(dir, 'banks'));
    writeFileSync(join(dir, 'banks.asm'), '; none\n');
    const pattern = (bank) => Array.from({ length: 6 }, (_, i) => (bank * 37 + i * 11 + 5) & 0xff);
    for (const bank of [0, 4, 6]) {
      writeFileSync(join(dir, 'banks', `bank${bank}.asm`), `        ORG 0xC000
        INCLUDE "main-symbols.asm"
        DEFB ${pattern(bank).join(', ')}
`);
    }
    // The patch has to be small: the slow block has few bytes free, and it is added at the end of it.
    await played(`
    ld a, 0
    ld de, expect0
    call check
    ld a, 4
    ld de, expect4
    call check
    ld a, 6
    ld de, expect6
    call check
    ld a, (SHIP_OUTLINES + ${SHIP_OUTLINES.length - 1})
    cp ${SHIP_OUTLINES[SHIP_OUTLINES.length - 1] & 0xff}
    jr nz, done
    ld a, 0x3f
    ld (buildings + BUILD_OPEN), a
    ld a, STATE_MAP
    ld (state), a
    jr done
expect0: DEFB ${pattern(0).join(', ')}
expect4: DEFB ${pattern(4).join(', ')}
expect6: DEFB ${pattern(6).join(', ')}
check:                              ; A = a bank, DE = what its first 6 bytes should be
    ld b, a
    ld a, (screen_port)
    and 0xF8
    or b
    ld bc, 0x7FFD
    out (c), a                      ; the bank at 0xC000
    ld hl, 0xC000
    ld b, 6
same:
    ld a, (de)
    cp (hl)
    jr nz, bad
    inc de
    inc hl
    djnz same
    ld bc, 0x7FFD
    ld a, (screen_port)
    out (c), a                      ; and bank 7 back
    ret
bad:
    ld bc, 0x7FFD
    ld a, (screen_port)
    out (c), a
    pop hl                          ; the caller's place: give up
done:`, (ink) => shows(ink, 9, 1, 'CHOOSE A ZONE') && shows(ink, 1, 13, 'DELTA'),
    { banks: join(dir, 'banks'), entries: join(dir, 'banks.asm') });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// No keys can be pressed, so these add a few instructions to the tape, run once after
// start-up, which put the game where the screen under test is about to happen.
const fiveAboard = `ld a, 5
    ld (cargo), a                   ; five of the first type aboard
    ld a, 9
    ld (stats + STATS_REQUIRED), a  ; where the level asks for nine`;

test('a return with ore counts it down into credits', { skip }, async () => {
  await played(`
    ${lastUpdateOfReturn}
    ${fiveAboard}`, (ink) => (
    shows(ink, 9, 3, 'ORE DELIVERED') && shows(ink, 11, 7, '0000')
      && shows(ink, 19, 7, '000050') && shows(ink, 19, 18, '000050')));
});

// Docks and then skips the countdown, which would need a key.
test('the mothership shows what was paid for the ore', { skip }, async () => {
  await played(`
    ld a, STATE_RETURNING
    ld (state), a
    ${fiveAboard}
    call game_dock
    ld hl, state
    ld a, STATE_MENU
    call state_change`, (ink) => (
    shows(ink, 11, 1, 'MOTHERSHIP') && shows(ink, 10, 3, 'PAID 000050')
      && shows(ink, 9, 4, 'MORE ORE NEEDED') && shows(ink, 10, 12, 'BUILD')
      && shows(ink, 10, 16, 'SHIPS')));
});

// The harness sees only the light colours (DELTA is yellow, ZETA white); the others are in the
// whole-screen comparison against JavaScript, attributes included (build.fuse.js).
test('the zone map shows, drawn from the slow block', { skip }, async () => {
  await played(`
    ld a, 0x3f                      ; every zone open: the harness cannot read the dark blue of closed ones
    ld (buildings + BUILD_OPEN), a
    ld a, STATE_MAP
    ld (state), a`, (ink) => (
    shows(ink, 9, 1, 'CHOOSE A ZONE') && shows(ink, 4, 22, 'W A S D MOVE')
    && shows(ink, 1, 13, 'DELTA') && shows(ink, 23, 13, 'ZETA') && !shows(ink, 1, 20, 'CREDITS')));
});

// The building screen fills all 24 rows: the panel is not there, and its keys are on row 22.
test('the building screen covers the status panel', { skip }, async () => {
  await played(`
    ld a, STATE_BUILD
    ld (state), a`, (ink) => (
    shows(ink, 4, 22, 'W S CHOOSE') && !shows(ink, 1, 20, 'CREDITS')));
});

// A zone's screen: its words from the slow block and its picture from the high block.
test('a zone\'s screen shows, with its picture from the high block', { skip }, async () => {
  await played(`
    ld a, PAGE_ZONE
    ld (buildings + BUILD_PAGE), a
    ld a, 4
    ld (buildings + BUILD_ZONE), a
    ld (buildings + BUILD_CURSOR), a
    ld a, STATE_MAP
    ld (state), a`, (ink) => (
    shows(ink, 2, 13, 'OBJECTIVE') && shows(ink, 2, 18, 'NEW HERE') && shows(ink, 12, 22, 'SPACE GO')
    && !shows(ink, 4, 22, 'W A S D MOVE') && inkAround(ink, 32, 24, 192, 80) > 150));
});

// The password's code and typing screens: their code and words are in the high block.
test('the code page and the typing screen show, from the high block', { skip }, async () => {
  await played(`
    call password_encode
    ld a, PAGE_CODE
    ld (buildings + BUILD_PAGE), a
    ld a, STATE_BUILD
    ld (state), a`, (ink) => (
    shows(ink, 14, 1, 'CODE') && shows(ink, 4, 22, 'SPACE BACK') && shows(ink, 4, 12, 'WRITE IT DOWN. ENTER IT')));
  await played(`
    call password_clear
    ld a, TITLE_ENTRY
    ld (state + STATE_CURSOR), a
    ld a, STATE_TITLE
    ld (state), a`, (ink) => (
    shows(ink, 9, 4, 'ENTER PASSWORD') && shows(ink, 4, 19, 'SPACE TRY  M BACK')));
});

// The notice of a completed zone is drawn from the slow block: the last zone on the spine says so.
test('the notice of the last zone completed shows', { skip }, async () => {
  await played(`
    ld a, 4
    ld (buildings + BUILD_NOTICE), a
    ld a, STATE_BUILD
    ld (state), a`, (ink) => (
    shows(ink, 5, 13, 'EVERY ZONE IS COMPLETE') && shows(ink, 10, 22, 'SPACE GO ON')
    && !shows(ink, 4, 22, 'W S CHOOSE')));
});

// The victory page is drawn from the slow block, with its picture from the high block.
test('the victory page shows, with its picture', { skip }, async () => {
  await played(`
    ld a, PAGE_WIN
    ld (buildings + BUILD_PAGE), a
    ld a, STATE_BUILD
    ld (state), a`, (ink) => (
    shows(ink, 12, 1, 'YOU WIN') && shows(ink, 9, 14, 'SHIPS OWNED') && shows(ink, 10, 22, 'SPACE GO ON')
    && !shows(ink, 4, 22, 'W S CHOOSE')));
});

// And the panel comes back when the screen is left, in both buffers.
test('leaving the building screen brings the status panel back', { skip }, async () => {
  const draw = `call draw_screen
    call screen_swap`;
  await played(`
    ld a, STATE_BUILD
    ld (state), a
    ${draw}
    ${draw}
    ld a, STATE_MENU
    ld (state), a
    ${draw}
    ${draw}`, (ink) => shows(ink, 1, 20, 'CREDITS') && shows(ink, 1, 21, 'FUEL'));
});

// The screen, its words, tables and routines are all in the slow block.
// The harness reads dark pixels as ink, which red and green are, so it can see only the yellow
// ore's column: the last.
test('the building screen shows the delivered ore in stock', { skip }, async () => {
  await played(`
    ld a, STATE_RETURNING
    ld (state), a
    ld a, 5
    ld (cargo + 6), a               ; five of the last type aboard
    call game_dock
    ld hl, state
    ld a, STATE_MENU
    call state_change
    ld hl, state
    ld a, STATE_BUILD
    call state_change
    xor a
    ld (state + STATE_CURSOR), a`, (ink) => (
    shows(ink, 10, 1, 'BUILD') && shows(ink, 17, 1, 'ALPHA') && shows(ink, 6, 7, 'SHIPYARD')
      && shows(ink, 28, 4, '0005')));
});

test('launching after a finished level starts the next one', { skip }, async () => {
  await played(`
    ld hl, stats + STATS_REQUIRED
    ld b, ORE_TYPES * 2
    xor a
none:
    ld (hl), a
    inc hl
    djnz none
    ld a, STATE_RETURNING
    ld (state), a
    call game_dock
    call game_launch`, (ink) => shows(ink, 23, 20, 'LEVEL 02'));
});

test('a wrecked ship ends at the game over screen', { skip }, async () => {
  await played(`
    ld a, STATE_PLAYING
    ld (state), a
    xor a
    ld (ship + SHIP_FLAGS), a`, (ink) => (
    shows(ink, 11, 8, 'GAME OVER') && shows(ink, 10, 12, 'PRESS SPACE')));
});
