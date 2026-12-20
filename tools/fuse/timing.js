// Timing log for the Fuse tests (intent/spectrum/test-speed.md). Each line of build/fuse-timing.jsonl is one JSON event:
// { at, file, kind, ms, ... }. `file` is the test file that was running (a test file is its own process).
// Reporting is in tools/fuse-timing.js. Turn it off with FUSE_TIMING=0.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TIMING_LOG = process.env.FUSE_TIMING_LOG
  ?? fileURLToPath(new URL('../../build/fuse-timing.jsonl', import.meta.url));
const enabled = process.env.FUSE_TIMING !== '0';

// Starts a new log: call it once before a whole run.
export function resetTiming(path = TIMING_LOG) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, '');
}

export function logTiming(kind, ms, details = {}) {
  if (!enabled) return;
  const event = { at: Date.now(), file: basename(process.argv[1] ?? ''), kind, ms: Math.round(ms), ...details };
  try {
    mkdirSync(dirname(TIMING_LOG), { recursive: true });
    appendFileSync(TIMING_LOG, `${JSON.stringify(event)}\n`);
  } catch {
    // a log that cannot be written must not fail a test
  }
}

// Runs `work`, logs how long it took as `kind`, and returns what it returned.
export async function timed(kind, details, work) {
  const start = performance.now();
  try {
    return await work();
  } finally {
    logTiming(kind, performance.now() - start, typeof details === 'function' ? details() : details);
  }
}
