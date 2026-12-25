// Runs Z80 test cases in the Fuse emulator (macOS). Needs pasmo, Fuse.app and swiftc.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  BANK_NUMBERS, buildBank, entriesOf, tape as tapeOf, writeBankSymbols, CODE_START, SLOW_START,
} from '../build-spectrum.js';
import { batches, loaderSource, readResults, SCRATCH } from './dump.js';
import { logTiming, timed } from './timing.js';

const FUSE = process.env.FUSE ?? '/Applications/Fuse.app/Contents/MacOS/Fuse';
const run = promisify(execFile);
const z80Folder = fileURLToPath(new URL('../../z80/', import.meta.url));

export const fuseMissing = existsSync(FUSE) ? false : 'Fuse is not installed';
export { SCRATCH };

// Notes when each test of a Fuse file ends, from inside its process. The reporter cannot: with files run side by side
// Node holds their results back to print them in order, so it hears of them late.
if (process.argv[1]?.endsWith('.fuse.js')) afterEach((t) => logTiming('ran', 0, { name: t.name }));

// A Mac left alone sleeps, and turns its display off, in the middle of a test run: Fuse stops,
// or its window cannot be read. `caffeinate` holds both off until this process ends. It cannot
// stop the sleep from a closed lid, which `waitClock` allows for.
let keptAwake = false;
function keepAwake() {
  if (keptAwake || process.platform !== 'darwin') return;
  keptAwake = true;
  const caffeinate = spawn('caffeinate', ['-d', '-i', '-w', String(process.pid)], { stdio: 'ignore' });
  caffeinate.on('error', () => {}); // without it the tests still run
  caffeinate.unref();
}

const LONGEST_STEP = 3000; // ms: a longer gap between two looks means the machine was asleep
const CAPTURE_TIMEOUT = 10000; // ms: a screenshot that hangs is given up

// How long has been spent waiting, not counting sleep: call the result at each look.
export function waitClock(now = Date.now) {
  let last = now();
  let waited = 0;
  const clock = () => {
    const time = now();
    waited += Math.min(time - last, LONGEST_STEP);
    clock.slept += Math.max(0, time - last - LONGEST_STEP);
    last = time;
    return waited;
  };
  clock.slept = 0; // how long the machine was asleep, which the timing log subtracts
  return clock;
}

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
  const limit = { timeout: CAPTURE_TIMEOUT };
  const window = (await run(windowFinder, [String(pid)], limit)).stdout.trim();
  if (!window) return null;
  const png = join(folder, 'shot.png');
  const bmp = join(folder, 'shot.bmp');
  await run('screencapture', ['-x', '-o', '-l', window, png], limit);
  await run('sips', ['-s', 'format', 'bmp', png, '--out', bmp], limit);
  return screensFrom(bmp);
}

// One launch of Fuse with a tape. `read(ink)` is tried on each look at the screen until it
// returns something. Returns that as `results`, or a reason for having none.
async function attempt(tape, read, windowFinder, folder, timeout) {
  let asleep = null;
  const fuse = spawn(FUSE, ['--machine', '128', '--no-sound', '--speed=1000', '--tape', tape], {
    stdio: 'ignore',
  });
  const exited = () => fuse.exitCode !== null || fuse.signalCode !== null;
  try {
    const waited = waitClock();
    asleep = waited;
    let looks = 0;
    let seen = 0; // screenshots taken
    while (waited() < timeout) {
      for (let wait = 0; wait < 5; wait++) { // a crash is noticed within 100 ms, not at the next look
        await sleep(100);
        if (exited()) return { reason: 'crashed' };
      }
      const screens = await capture(windowFinder, fuse.pid, folder).catch(() => null);
      looks++;
      if (screens) seen++;
      for (const ink of screens ?? []) {
        const results = read(ink);
        if (results) return { results };
      }
    }
    // No screenshots at all points at the window or the display, not at the Z80.
    return { reason: `did not finish (${seen} of ${looks} looks saw the window)` };
  } finally {
    if (asleep?.slept) logTiming('asleep', asleep.slept);
    if (!exited()) {
      fuse.kill('SIGKILL'); // only the Fuse started here
      await new Promise((resolve) => fuse.once('exit', resolve));
    }
  }
}

// Fuse 1.5.6 sometimes crashes while opening its window, so a crash is tried again. Four
// tries were not always enough.
async function launch(tape, read, windowFinder, folder, timeout) {
  for (let tries = 1; ; tries++) {
    const start = performance.now();
    const { results, reason } = await attempt(tape, read, windowFinder, folder, timeout);
    logTiming('fuse', performance.now() - start, { try: tries, outcome: results ? 'results' : reason });
    if (results) return results;
    if (reason !== 'crashed' || tries === 8) throw new Error(`Fuse run ${reason}`);
  }
}

// A folder to work in, with the window finder built in it, removed afterwards.
// The window finder is built once for each version of its source, and kept in the temporary folder for the next call (building
// it took 13% of a whole run, 0.5 to 2 s a call).
function windowFinderBuilt() {
  const source = fileURLToPath(new URL('winid.swift', import.meta.url));
  const hash = createHash('sha1').update(readFileSync(source)).digest('hex').slice(0, 12);
  const built = join(tmpdir(), `space-miner-winid-${hash}`);
  if (existsSync(built)) return built;
  const partial = `${built}.${process.pid}`; // another test file may be building it too
  execFileSync('swiftc', ['-O', source, '-o', partial], { stdio: 'pipe' });
  renameSync(partial, built);
  return built;
}

async function inFolder(work) {
  const folder = mkdtempSync(join(tmpdir(), 'space-miner-fuse-'));
  try {
    const windowFinder = await timed('swiftc', {}, async () => windowFinderBuilt());
    return await work(folder, windowFinder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// Loads a whole tape, and waits until `read(ink)` returns something: `ink(x, y)` is whether
// that pixel of the 256x192 screen is dark.
export async function runTape(tape, read, { timeout = 30000 } = {}) {
  keepAwake();
  return timed('runTape', {}, () => inFolder((folder, windowFinder) => launch(tape, read, windowFinder, folder, timeout)));
}

// The test program with the game's banks: assembled first, then each bank file against its names, and a tape
// that loads them as the game's does. A block the program does not have is one byte.
function assembleWithBanks(folder, slowBlock) {
  execFileSync('pasmo', ['--bin', '-I', z80Folder, 'test.asm', 'test.bin', 'test.sym'], { cwd: folder, stdio: 'pipe' });
  const symbols = readFileSync(join(folder, 'test.sym'), 'utf8');
  const entries = entriesOf();
  writeBankSymbols(folder, symbols, entries);
  const banks = {};
  for (const bank of BANK_NUMBERS) {
    const file = join(z80Folder, 'banks', `bank${bank}.asm`);
    if (existsSync(file)) banks[bank] = buildBank(bank, file, folder, entries);
  }
  const image = readFileSync(join(folder, 'test.bin'));
  const split = slowBlock ? CODE_START - SLOW_START : 0;
  const none = Buffer.from([0]);
  writeFileSync(join(folder, 'test'), tapeOf(slowBlock ? image.subarray(0, split) : none, image.subarray(split), none, CODE_START, banks));
}

async function runBatch(cases, includes, windowFinder, folder, timeout, slowBlock, banks) {
  writeFileSync(join(folder, 'test.asm'), loaderSource(cases, includes, { slowBlock, banks }));
  await timed('pasmo', { cases: cases.length }, async () => {
    if (banks) assembleWithBanks(folder, slowBlock);
    else execFileSync('pasmo', ['--tapbas', '-I', z80Folder, 'test.asm', 'test'], { cwd: folder, stdio: 'pipe' });
  });
  return launch(join(folder, 'test'), (ink) => readResults(ink, cases), windowFinder, folder,
    timeout);
}

// Each case is { code, result: [address, length] }: Z80 instructions to run, and the memory
// to read afterwards. The screen bitmap is cleared before each case. `includes` are files
// under z80/. `slowBlock` and `banks` are as for loaderSource; with `banks` the code in z80/banks/ is loaded too. Resolves to one Uint8Array per case.
export async function runZ80(cases, {
  includes = [], timeout = 30000, slowBlock = false, banks = false,
} = {}) {
  keepAwake();
  const groups = batches(cases);
  return timed('runZ80', { cases: cases.length, batches: groups.length, slowBlock }, () => inFolder(async (folder, windowFinder) => {
    const results = [];
    for (const batch of groups) {
      results.push(...await runBatch(batch, includes, windowFinder, folder, timeout, slowBlock, banks));
    }
    return results;
  }));
}
