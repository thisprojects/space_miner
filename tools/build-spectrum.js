// Builds the Spectrum tape: node tools/build-spectrum.js (needs pasmo).
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CODE_START = 0x8000;
export const CODE_LIMIT = 0xbb00; // above are the interrupt vector, its table and the stack

const source = fileURLToPath(new URL('../z80/', import.meta.url));

// Writes space_miner.tap, .bin and .sym into outDir and returns the code size.
export function build(outDir) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  // pasmo names the tape block after the output path, so run it in the output folder to
  // keep local folder names out of the tape.
  const pasmo = (format, ...files) => execFileSync(
    'pasmo', [format, '-I', source, join(source, 'main.asm'), ...files],
    { cwd: out, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  pasmo('--bin', 'space_miner.bin', 'space_miner.sym');
  const size = statSync(join(out, 'space_miner.bin')).size;
  if (CODE_START + size > CODE_LIMIT) {
    throw new RangeError(`code is ${size} bytes and does not fit in bank 2`);
  }
  pasmo('--tapbas', 'SpaceMiner');
  renameSync(join(out, 'SpaceMiner'), join(out, 'space_miner.tap'));
  return size;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const size = build(fileURLToPath(new URL('../build/', import.meta.url)));
  console.log(`build/space_miner.tap: ${size} of ${CODE_LIMIT - CODE_START} bytes used`);
}
