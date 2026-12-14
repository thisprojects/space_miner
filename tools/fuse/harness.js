// Runs Z80 test cases in the Fuse emulator (macOS). Needs pasmo, Fuse.app and swiftc.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { batches, loaderSource, readResults, SCRATCH } from './dump.js';

const FUSE = process.env.FUSE ?? '/Applications/Fuse.app/Contents/MacOS/Fuse';
const run = promisify(execFile);
const z80Folder = fileURLToPath(new URL('../../z80/', import.meta.url));

export const fuseMissing = existsSync(FUSE) ? false : 'Fuse is not installed';
export { SCRATCH };

// Ink is black and paper light grey. Fuse smooths the picture when the window is not a whole
// multiple of 320x240, and how much differs between displays, so no one sample position (in
// screenshot pixels) or darkness reads every picture. All of these are tried: the checksum
// on the results says which read it correctly.
const OFFSETS = [-0.9, -0.55, -0.2];
const DARKNESS = [250, 300, 350]; // ink is below this sum of red, green and blue

// A screenshot as a BMP file, giving an `ink(x, y)` for the 256x192 screen for each way of
// reading it. Fuse draws a 320x240 picture, border included, below its title bar.
function screensFrom(path) {
  const data = readFileSync(path);
  const start = data.readUInt32LE(10);
  const width = data.readInt32LE(18);
  const height = data.readInt32LE(22);
  const size = data.readUInt16LE(28) >> 3;
  const stride = (width * size + 3) & ~3;
  const scale = width / 320;
  return OFFSETS.flatMap((offset) => DARKNESS.map((limit) => (x, y) => {
    const top = Math.abs(height) - 240 * scale + offset;
    const column = Math.floor((32 + x + 0.5) * scale);
    const line = Math.floor(top + (24 + y + 0.5) * scale);
    const row = height > 0 ? height - 1 - line : line;
    const at = start + row * stride + column * size;
    return data[at] + data[at + 1] + data[at + 2] < limit;
  }));
}

async function capture(windowFinder, pid, folder) {
  const window = (await run(windowFinder, [String(pid)])).stdout.trim();
  if (!window) return null;
  const png = join(folder, 'shot.png');
  const bmp = join(folder, 'shot.bmp');
  await run('screencapture', ['-x', '-o', '-l', window, png]);
  await run('sips', ['-s', 'format', 'bmp', png, '--out', bmp]);
  return screensFrom(bmp);
}

// One launch of Fuse. Returns the results, or a reason for having none.
async function attempt(tape, cases, windowFinder, folder, timeout) {
  const fuse = spawn(FUSE, ['--machine', '128', '--no-sound', '--speed=1000', '--tape', tape], {
    stdio: 'ignore',
  });
  const exited = () => fuse.exitCode !== null || fuse.signalCode !== null;
  try {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      await sleep(500);
      if (exited()) return { reason: 'crashed' };
      const screens = await capture(windowFinder, fuse.pid, folder).catch(() => null);
      for (const ink of screens ?? []) {
        const results = readResults(ink, cases);
        if (results) return { results };
      }
    }
    return { reason: 'did not finish' };
  } finally {
    if (!exited()) {
      fuse.kill('SIGKILL'); // only the Fuse started here
      await new Promise((resolve) => fuse.once('exit', resolve));
    }
  }
}

async function runBatch(cases, includes, windowFinder, folder, timeout) {
  writeFileSync(join(folder, 'test.asm'), loaderSource(cases, includes));
  execFileSync('pasmo', ['--tapbas', '-I', z80Folder, 'test.asm', 'test'], {
    cwd: folder,
    stdio: 'pipe',
  });
  // Fuse 1.5.6 sometimes crashes while opening its window, so a crash is tried again. Four
  // tries were not always enough.
  for (let tries = 1; ; tries++) {
    const { results, reason } = await attempt(
      join(folder, 'test'), cases, windowFinder, folder, timeout,
    );
    if (results) return results;
    if (reason !== 'crashed' || tries === 8) throw new Error(`Fuse run ${reason}`);
  }
}

// Each case is { code, result: [address, length] }: Z80 instructions to run, and the memory
// to read afterwards. The screen bitmap is cleared before each case. `includes` are files
// under z80/. Resolves to one Uint8Array per case.
export async function runZ80(cases, { includes = [], timeout = 30000 } = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'space-miner-fuse-'));
  try {
    const windowFinder = join(folder, 'winid');
    const source = fileURLToPath(new URL('winid.swift', import.meta.url));
    execFileSync('swiftc', ['-O', source, '-o', windowFinder], { stdio: 'pipe' });
    const results = [];
    for (const batch of batches(cases)) {
      results.push(...await runBatch(batch, includes, windowFinder, folder, timeout));
    }
    return results;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
