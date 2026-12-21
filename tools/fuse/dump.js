// The pure half of the Fuse harness: writes the loader program and reads its results back
// from a screenshot of the Spectrum screen.

export const SCRATCH = 0xf400; // 256 bytes that test cases may use
export const RECORDS = 0xf500; // where records under test are loaded
export const RECORDS_SIZE = 0x0a00;
// With `banks`, bank 7 is paged out while a bank's code runs, so the records it reads go below 0xC000: in the
// memory BASIC has finished with, contended as bank 7 is.
export const LOW_RECORDS = 0x5b00;
export const LOW_RECORDS_SIZE = 0x0500;
const DATA_PER_PROGRAM = 3000; // room for cases' own data beside the code under test
const CASE_CODE = 64; // about what one case's instructions take
// Results, scratch and records sit in bank 7 above its screen, paged in at 0xC000, leaving
// bank 2 to the program as in the game.
const RESULTS = 0xdc00;
const PROGRAM_LIMIT = 0xbb00; // as CODE_LIMIT: above are the interrupt table and stack
const SHOW_BANK_5 = 0x17; // with bank 7 at 0xC000
const HEADER = 4; // two marker bytes and a 16-bit checksum
export const CAPACITY = 6144 - HEADER; // result bytes that fit on one screen
const MARKER = [0x5a, 0x38];

// About how many bytes a case's instructions take: 3 for each line that is one, as the data is counted by the case.
function codeBytes(code) {
  if (typeof code !== 'string') return 0;
  return 3 * code.split('\n').filter((line) => /^\s+[a-z]/i.test(line) && !/^\s*(DEF[BWS]|LOCAL|PROC|ENDP|;)/i.test(line)).length;
}

// Groups cases so that each group's results fit on one screen, and cases that carry `data`
// bytes leave room for the program.
export function batches(cases) {
  const groups = [];
  let size = CAPACITY + 1;
  let program = 0;
  for (const testCase of cases) {
    const length = testCase.result[1];
    if (length > CAPACITY) throw new RangeError(`a result of ${length} bytes is too big`);
    const carried = testCase.data ? testCase.data + Math.max(CASE_CODE, codeBytes(testCase.code)) : 0;
    if (size + length > CAPACITY || program + carried > DATA_PER_PROGRAM) {
      groups.push([]);
      size = 0;
      program = 0;
    }
    program += carried;
    groups.at(-1).push(testCase);
    size += length;
  }
  return groups;
}

// One program that runs every case, then shows all the results as pixels. With `slowBlock`, code
// marked IN_SLOW_RAM goes at 0x6000 as in the game, for a program too big for bank 2 or whose
// timing should include that memory's contention. Otherwise everything stays together.
// With `banks`, the program calls code in bank 0 through the game's stubs, which restore screen_port:
// it is set here, and defined here if screen.asm is not among the includes.
export function loaderSource(cases, includes, { slowBlock = false, banks = false } = {}) {
  if (banks && cases.some((testCase) => testCase.hidden)) {
    throw new Error('these records are in bank 7, which a bank\'s code cannot see: make the case with recordCase(…, { banks: true })');
  }
  const recordsAt = banks ? LOW_RECORDS : RECORDS;
  const port = banks ? `        ld (screen_port), a\n` : '';
  const ownPort = banks && !includes.includes('platform/screen.asm') ? `screen_port:    DEFB ${SHOW_BANK_5}\n` : '';
  const runs = cases.map(({ code, result: [address, length] }) => `
        call h_clear
        PROC
${code}
        ENDP
        di
        im 1
        ld sp, 0xC000
        ld hl, ${address}
        ld de, (h_next)
        ld bc, ${length}
        ldir
        ld (h_next), de`).join('\n');
  const total = cases.reduce((sum, { result }) => sum + result[1], 0);
  // The high block (bank 7 above 0xDB00) is where results go here, so its contents join the slow block.
  const sections = slowBlock ? 'HIGH_IN_SLOW    EQU 1\n        INCLUDE "memory.asm"' : `IN_SLOW_RAM     MACRO
        ENDM
IN_HIGH_RAM     MACRO
        ENDM
IN_FAST_RAM     MACRO
        ENDM`;
  return `H_SCRATCH       EQU ${SCRATCH}
RECORDS_AT      EQU ${recordsAt}        ; where the game's records are (game-records.asm)
${sections}

        ORG 0x8000
h_start:
        di
        ld sp, 0xC000
        ld bc, 0x7FFD
        ld a, ${SHOW_BANK_5}
        out (c), a
${port}${runs}

        ld bc, 0x7FFD                   ; show screen 5 again
        ld a, ${SHOW_BANK_5}
        out (c), a
        call h_clear
        ld hl, 0x5800                   ; black ink on white paper
        ld de, 0x5801
        ld bc, 767
        ld (hl), 0x38
        ldir
        ld hl, ${RESULTS}
        ld de, ${0x4000 + HEADER}
        ld bc, ${total}
        ldir
        ld hl, ${RESULTS}               ; checksum: the sum of the result bytes
        ld bc, ${total}
        ld de, 0
h_sum:
        ld a, (hl)
        add a, e
        ld e, a
        jr nc, h_no_carry
        inc d
h_no_carry:
        inc hl
        dec bc
        ld a, b
        or c
        jr nz, h_sum
        ld (0x4002), de
        ld hl, ${MARKER[0] | (MARKER[1] << 8)}        ; written last: the results are complete
        ld (0x4000), hl
h_stop:
        jr h_stop

h_clear:
        ld hl, 0x4000
        ld de, 0x4001
        ld bc, 6143
        ld (hl), 0
        ldir
        ret

h_next:
        DEFW ${RESULTS}
${ownPort}
${includes.map((file) => `        INCLUDE "${file}"`).join('\n')}
h_end:
        IF h_end > ${PROGRAM_LIMIT}
        .ERROR the test program does not fit in bank 2
        ENDIF

        END h_start
`;
}

// Where byte `offset` of the Spectrum bitmap (from 0x4000) appears on the screen.
export function screenPosition(offset) {
  return {
    x: (offset & 31) << 3,
    y: ((offset >> 11) << 6) | (((offset >> 5) & 7) << 3) | ((offset >> 8) & 7),
  };
}

// `ink(x, y)` tells whether a screen pixel is set. Returns one array of bytes per case, or
// null if the screen does not yet hold a complete set of results.
export function readResults(ink, cases) {
  const byte = (offset) => {
    const { x, y } = screenPosition(offset);
    let value = 0;
    for (let bit = 0; bit < 8; bit++) value = (value << 1) | (ink(x + bit, y) ? 1 : 0);
    return value;
  };
  if (byte(0) !== MARKER[0] || byte(1) !== MARKER[1]) return null;
  let offset = HEADER;
  let sum = 0;
  const results = cases.map(({ result: [, length] }) => {
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      bytes[i] = byte(offset++);
      sum = (sum + bytes[i]) & 0xffff;
    }
    return bytes;
  });
  return sum === (byte(2) | (byte(3) << 8)) ? results : null;
}
