// Builds the Spectrum tape: node tools/build-spectrum.js (needs pasmo).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SLOW_START = 0x6000; // contended: what runs only when there is time to spare
export const SLOW_LIMIT = 0x8000;
export const CODE_START = 0x8000;
export const CODE_LIMIT = 0xbb00; // above are empty buffers, the interrupt table and the stack

const source = fileURLToPath(new URL('../z80/', import.meta.url));

// A block of a .tap file: its length, a flag, the bytes and their exclusive or.
function block(flag, bytes) {
  const out = Buffer.alloc(bytes.length + 4);
  out.writeUInt16LE(bytes.length + 2, 0);
  out[2] = flag;
  out.set(bytes, 3);
  out[out.length - 1] = bytes.reduce((sum, byte) => sum ^ byte, flag);
  return out;
}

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

// The BASIC loader: 10 CLEAR 24575: LOAD ""CODE : LOAD ""CODE : RANDOMIZE USR <entry>
function loader(entry) {
  const CLEAR = 0xfd;
  const LOAD = 0xef;
  const IN_CODE = 0xaf;
  const RANDOMIZE = 0xf9;
  const USR = 0xc0;
  // A number is its digits, then a marker and its value in the ROM's short integer form.
  const number = (n) => [...Buffer.from(String(n)), 0x0e, 0, 0, n & 0xff, n >> 8, 0];
  const load = [LOAD, 0x22, 0x22, IN_CODE];
  const text = [CLEAR, ...number(SLOW_START - 1), 0x3a, ...load, 0x3a, ...load, 0x3a,
    RANDOMIZE, USR, ...number(entry), 0x0d];
  return Buffer.from([0, 10, text.length & 0xff, text.length >> 8, ...text]);
}

// The whole tape: the two blocks, and a loader that enters at `entry`.
export function tape(slow, fast, entry) {
  const basic = loader(entry);
  return Buffer.concat([
    file(PROGRAM, 'SpaceMiner', basic, 10, basic.length),
    file(CODE, 'slow', slow, SLOW_START, 0x8000),
    file(CODE, 'fast', fast, CODE_START, 0x8000),
  ]);
}

// Writes space_miner.tap, .bin and .sym into outDir. Returns the bytes used in each block.
export function build(outDir) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  execFileSync(
    'pasmo', ['--bin', '-I', source, join(source, 'main.asm'), 'space_miner.bin', 'space_miner.sym'],
    { cwd: out, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const symbols = readFileSync(join(out, 'space_miner.sym'), 'utf8');
  const symbol = (name) => {
    const found = symbols.match(new RegExp(`^${name}\\s+EQU\\s+([0-9A-F]+)H`, 'm'));
    if (!found) throw new Error(`no symbol ${name}`);
    return parseInt(found[1], 16);
  };
  // The image runs from the lowest address used, the slow block, to the end of the fast one.
  const image = readFileSync(join(out, 'space_miner.bin'));
  const slow = image.subarray(0, symbol('SLOW_END') - SLOW_START);
  const fast = image.subarray(CODE_START - SLOW_START, symbol('FAST_END') - SLOW_START);
  if (SLOW_START + slow.length > SLOW_LIMIT) {
    throw new RangeError(`the slow block is ${slow.length} bytes and does not fit below 0x8000`);
  }
  if (CODE_START + fast.length > CODE_LIMIT) {
    throw new RangeError(`code is ${fast.length} bytes and does not fit in bank 2`);
  }
  writeFileSync(join(out, 'space_miner.tap'), tape(slow, fast, symbol('start')));
  return { slow: slow.length, fast: fast.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { slow, fast } = build(fileURLToPath(new URL('../build/', import.meta.url)));
  console.log(`build/space_miner.tap: ${fast} of ${CODE_LIMIT - CODE_START} bytes used in bank 2, `
    + `${slow} of ${SLOW_LIMIT - SLOW_START} in the slow block`);
}
