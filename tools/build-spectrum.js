// Builds the Spectrum tape: node tools/build-spectrum.js (needs pasmo).
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SLOW_START = 0x6000; // contended: what runs only when there is time to spare
export const SLOW_LIMIT = 0x8000;
export const HIGH_START = 0xdb00; // bank 7 above screen B (0xC000-0xDAFF), paged in all the time
export const HIGH_LIMIT = 0x10000;
export const CODE_START = 0x8000;
export const CODE_LIMIT = 0xbb00; // above are empty buffers, the interrupt table and the stack
export const BANK_START = 0xc000; // banks 0, 4 and 6 are paged in here for their block, one at a time
export const BANK_LIMIT = 0x10000;
export const BANK_NUMBERS = [0, 4, 6]; // the uncontended banks that are free: 2 is the game's, 5 and 7 the screens

const source = fileURLToPath(new URL('../z80/', import.meta.url));
const BANK_FOLDER = fileURLToPath(new URL('../z80/banks/', import.meta.url));
const ENTRIES_FILE = fileURLToPath(new URL('../z80/banks.asm', import.meta.url));

// A block of a .tap file: its length, a flag, the bytes and their exclusive or.
function block(flag, bytes) {
  const out = Buffer.alloc(bytes.length + 4);
  out.writeUInt16LE(bytes.length + 2, 0);
  out[2] = flag;
  out.set(bytes, 3);
  out[out.length - 1] = bytes.reduce((sum, byte) => sum ^ byte, flag);
  return out;
}

const BANK_7_SHOWN = 0x17; // bank 7 at 0xC000, the 48K ROM, screen 5 shown: as the game sets it
const BANKM = 0x5b5c; // the 128K ROM's copy of port 0x7FFD, which it writes back after paging its own routines
const PROGRAM = 0;
const CODE = 3;

// A file as the ROM's LOAD expects it: a header block, then the data.
function file(type, name, bytes, first, second) {
  const header = Buffer.alloc(17);
  header[0] = type;
  header.write(name.padEnd(10), 1, 'latin1');
  header.writeUInt16LE(bytes.length, 11);
  header.writeUInt16LE(first, 13); // a program's starting line, or where code loads
  header.writeUInt16LE(second, 15);
  return Buffer.concat([block(0x00, header), block(0xff, bytes)]);
}

// The BASIC loader: 10 CLEAR 24575: LOAD ""CODE : LOAD ""CODE : [POKE 23388,16+b : OUT 32765,16+b :
// LOAD ""CODE : ... for each bank b with a block] POKE 23388,23 : OUT 32765,23 : LOAD ""CODE : RANDOMIZE USR
// <entry>. Each OUT pages a bank in at 0xC000 (with the 48K ROM) for the block after it, bank 7 last, so
// that it is the one the game finds; the POKE sets the 128K ROM's copy of the port, so that it does not
// page the old bank back.
function loader(entry, banks = []) {
  const CLEAR = 0xfd;
  const LOAD = 0xef;
  const IN_CODE = 0xaf;
  const RANDOMIZE = 0xf9;
  const OUT = 0xdf;
  const POKE = 0xf4;
  const USR = 0xc0;
  // A number is its digits, then a marker and its value in the ROM's short integer form.
  const number = (n) => [...Buffer.from(String(n)), 0x0e, 0, 0, n & 0xff, n >> 8, 0];
  const load = [LOAD, 0x22, 0x22, IN_CODE];
  // Bank `bank` at 0xC000, with the 48K ROM (bit 4), for the LOAD that follows.
  const page = (bank) => [
    POKE, ...number(BANKM), 0x2c, ...number(0x10 | bank), 0x3a,
    OUT, ...number(0x7ffd), 0x2c, ...number(0x10 | bank), 0x3a, ...load, 0x3a];
  const text = [CLEAR, ...number(SLOW_START - 1), 0x3a, ...load, 0x3a, ...load, 0x3a,
    ...banks.flatMap(page), ...page(7),
    RANDOMIZE, USR, ...number(entry), 0x0d];
  return Buffer.from([0, 10, text.length & 0xff, text.length >> 8, ...text]);
}

// The whole tape: the three blocks, a block for each bank in `banks` (bank number to bytes, loaded
// at 0xC000 before the high block), and a loader that enters at `entry`.
export function tape(slow, fast, high, entry, banks = {}) {
  const numbers = BANK_NUMBERS.filter((bank) => banks[bank]);
  const basic = loader(entry, numbers);
  return Buffer.concat([
    file(PROGRAM, 'SpaceMiner', basic, 10, basic.length),
    file(CODE, 'slow', slow, SLOW_START, 0x8000),
    file(CODE, 'fast', fast, CODE_START, 0x8000),
    ...numbers.map((bank) => file(CODE, `bank${bank}`, banks[bank], BANK_START, 0x8000)),
    file(CODE, 'high', high, HIGH_START, 0x8000),
  ]);
}

// The entries a bank must have: lines `NAME_AT EQU 0xC000 ; bank 0` in the entries file, each the
// address of a `jp name` at the start of that bank, where `name` is NAME in lower case.
export function entriesOf(path = ENTRIES_FILE) {
  if (!existsSync(path)) return [];
  const found = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = line.match(/^(\w+)_AT\s+EQU\s+(0x[0-9A-Fa-f]+|\d+)\s*;\s*bank\s+(\d+)/);
    if (match) found.push({ label: `${match[1]}_AT`, routine: match[1].toLowerCase(), at: Number(match[2]), bank: Number(match[3]) });
  }
  return found;
}

// Assembles the bank's file at 0xC000, with the main program's symbols, and checks its size and
// its entries. Returns its bytes.
export function buildBank(bank, file, out, entries) {
  const name = `bank${bank}`;
  const run = spawnSync('pasmo', ['--bin', '-I', source, '-I', out, file, `${name}.bin`, `${name}.sym`],
    { cwd: out, encoding: 'utf8' });
  if (run.error || run.status !== 0) {
    throw new Error(`bank ${bank} did not assemble: ${(run.error?.message ?? run.stderr).trim()}`);
  }
  // Past 0xFFFF pasmo only warns, and writes an empty file: a bank that big would load as nothing.
  if (/64KB limit/.test(run.stderr)) throw new RangeError(`bank ${bank} is more than 16,384 bytes and does not fit`);
  const bytes = readFileSync(join(out, `${name}.bin`));
  if (bytes.length === 0) throw new RangeError(`bank ${bank} has nothing in it`);
  if (BANK_START + bytes.length > BANK_LIMIT) {
    throw new RangeError(`bank ${bank} is ${bytes.length} bytes and does not fit in 16,384`);
  }
  const symbols = readFileSync(join(out, `${name}.sym`), 'utf8');
  for (const entry of entries.filter((one) => one.bank === bank)) {
    const found = symbols.match(new RegExp(`^${entry.routine}\\s+EQU\\s+([0-9A-F]+)H`, 'mi'));
    const at = entry.at - BANK_START;
    const jump = at >= 0 && at + 3 <= bytes.length && bytes[at] === 0xc3 ? bytes.readUInt16LE(at + 1) : -1;
    if (!found || jump !== parseInt(found[1], 16)) {
      throw new Error(`${entry.label} (bank ${bank}, 0x${entry.at.toString(16)}) is not a jump to ${entry.routine}`);
    }
  }
  return bytes;
}

// Writes space_miner.tap, .bin and .sym into outDir. Returns the bytes used in each of the three blocks,
// and `banks`: the bytes in each bank that has a file bankN.asm in `banks` (a folder, z80/banks/ unless
// given), whose entries are in the file `entries` (z80/banks.asm). Each bank file is assembled with
// main-symbols.asm, which this writes: the names the main program defines, and nothing else of it.
// Writes main-symbols.asm in `out`, from the symbol file of the program that calls the banks: every
// real name it defines (pasmo also lists numbered local labels), except those with a `_AT` entry,
// which are stubs there for routines a bank defines.
export function writeBankSymbols(out, symbols, entries) {
  const stubs = new Set(entries.map((entry) => entry.routine));
  const given = symbols.split('\n').filter((line) => /^[A-Za-z_]\w*\s+EQU\s+[0-9A-F]+H\s*$/.test(line)
    && !stubs.has(line.split(/\s/)[0]));
  writeFileSync(join(out, 'main-symbols.asm'), `${given.join('\n')}\n`);
}

export function build(outDir, { banks = BANK_FOLDER, entries = ENTRIES_FILE } = {}) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  execFileSync(
    'pasmo', ['--bin', '-I', source, join(source, 'main.asm'), 'space_miner.bin', 'space_miner.sym'],
    { cwd: out, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const symbols = readFileSync(join(out, 'space_miner.sym'), 'utf8');
  const wanted = entriesOf(entries);
  writeBankSymbols(out, symbols, wanted);
  const symbol = (name) => {
    const found = symbols.match(new RegExp(`^${name}\\s+EQU\\s+([0-9A-F]+)H`, 'm'));
    if (!found) throw new Error(`no symbol ${name}`);
    return parseInt(found[1], 16);
  };
  // The image runs from the lowest address used, the slow block, to the end of the fast one.
  const image = readFileSync(join(out, 'space_miner.bin'));
  const slow = image.subarray(0, symbol('SLOW_END') - SLOW_START);
  const fast = image.subarray(CODE_START - SLOW_START, symbol('FAST_END') - SLOW_START);
  const high = image.subarray(HIGH_START - SLOW_START, symbol('HIGH_END') - SLOW_START);
  if (HIGH_START + high.length > HIGH_LIMIT) {
    throw new RangeError(`the high block is ${high.length} bytes and does not fit above 0xDB00`);
  }
  if (SLOW_START + slow.length > SLOW_LIMIT) {
    throw new RangeError(`the slow block is ${slow.length} bytes and does not fit below 0x8000`);
  }
  if (CODE_START + fast.length > CODE_LIMIT) {
    throw new RangeError(`code is ${fast.length} bytes and does not fit in bank 2`);
  }
  const bankBytes = {};
  for (const bank of BANK_NUMBERS) {
    const file = join(banks, `bank${bank}.asm`);
    if (existsSync(file)) bankBytes[bank] = buildBank(bank, file, out, wanted);
    else if (wanted.some((entry) => entry.bank === bank)) throw new Error(`entries name bank ${bank}, which has no file ${file}`);
  }
  for (const entry of wanted) {
    if (!BANK_NUMBERS.includes(entry.bank)) throw new Error(`${entry.label} names bank ${entry.bank}: only ${BANK_NUMBERS.join(', ')} can hold code`);
  }
  writeFileSync(join(out, 'space_miner.tap'), tape(slow, fast, high, symbol('start'), bankBytes));
  return {
    slow: slow.length,
    fast: fast.length,
    high: high.length,
    banks: Object.fromEntries(Object.entries(bankBytes).map(([bank, bytes]) => [bank, bytes.length])),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {
    slow, fast, high, banks,
  } = build(fileURLToPath(new URL('../build/', import.meta.url)));
  const inBanks = Object.entries(banks).map(([bank, size]) => `, ${size} of ${BANK_LIMIT - BANK_START} in bank ${bank}`).join('');
  console.log(`build/space_miner.tap: ${fast} of ${CODE_LIMIT - CODE_START} bytes used in bank 2, `
    + `${slow} of ${SLOW_LIMIT - SLOW_START} in the slow block, `
    + `${high} of ${HIGH_LIMIT - HIGH_START} in the high block${inBanks}`);
}
