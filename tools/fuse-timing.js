// Where the Fuse tests spend their time. Reads build/fuse-timing.jsonl (harness work) and build/fuse-tests.jsonl (each
// test's result and time), written by `npm run test:spectrum`.
//   node tools/fuse-timing.js            the report
//   node tools/fuse-timing.js --reset    empty both logs (the npm script does this before a run)
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { TIMING_LOG, resetTiming } from './fuse/timing.js';

export const TESTS_LOG = fileURLToPath(new URL('../build/fuse-tests.jsonl', import.meta.url));

function readLines(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;

// Joins the harness events to the test they happened in (same file, inside the test's start and end).
export function report(events, tests) {
  // When each test really ran: its end as its own process noted it (`ran`), where there is one.
  const run = tests.filter((t) => t.kind === 'test').map((test) => {
    const ran = events.find((e) => e.kind === 'ran' && e.file === test.file && e.name === test.name);
    return ran ? { ...test, start: ran.at - test.ms, at: ran.at } : test;
  });
  const rows = run.map((test) => {
    const inside = events.filter((e) => e.file === test.file && e.at >= test.start && e.at <= test.at + 50);
    const sum = (kind) => inside.filter((e) => e.kind === kind).reduce((total, e) => total + e.ms, 0);
    const fuse = inside.filter((e) => e.kind === 'fuse');
    const asleep = sum('asleep'); // the machine slept in the middle of the test: not the test's time
    return {
      file: test.file, name: test.name, status: test.status, ms: Math.max(0, test.ms - asleep), asleep,
      swiftc: sum('swiftc'), pasmo: sum('pasmo'), fuse: Math.max(0, sum('fuse') - asleep),
      launches: fuse.length, retries: fuse.filter((e) => e.outcome !== 'results').length,
      runs: inside.filter((e) => e.kind === 'runZ80' || e.kind === 'runTape').length,
      cases: inside.filter((e) => e.kind === 'runZ80').reduce((total, e) => total + e.cases, 0),
    };
  });
  const lines = [];
  const total = rows.reduce((t, r) => t + r.ms, 0);
  const slept = rows.reduce((t, r) => t + r.asleep, 0);
  lines.push(`${rows.length} tests, ${seconds(total)} in all${slept ? ` (the machine was asleep for another ${seconds(slept)}, left out)` : ''}`);
  // Test files run side by side, so the time waited is from the first test's start to the last one's end, not the sum.
  if (run.length) lines.push(`  ${seconds(Math.max(...run.map((t) => t.at)) - Math.min(...run.map((t) => t.start)))} from the first test's start to the last one's end`);
  const phase = (key) => rows.reduce((t, r) => t + r[key], 0);
  lines.push(`  of which swiftc ${seconds(phase('swiftc'))}, pasmo ${seconds(phase('pasmo'))}, Fuse ${seconds(phase('fuse'))}, `
    + `${rows.reduce((t, r) => t + r.launches, 0)} Fuse launches, ${rows.reduce((t, r) => t + r.retries, 0)} of them retries`);
  lines.push('', 'Slowest tests:');
  for (const r of [...rows].sort((a, b) => b.ms - a.ms).slice(0, 15)) {
    lines.push(`  ${seconds(r.ms).padStart(7)}  ${r.file}: ${r.name}  [swiftc ${seconds(r.swiftc)}, pasmo ${seconds(r.pasmo)}, `
      + `Fuse ${seconds(r.fuse)} in ${r.launches} launches, ${r.cases} cases]`);
  }
  const retried = rows.filter((r) => r.retries > 0);
  lines.push('', retried.length ? 'Tests where Fuse was launched again after a crash or a timeout:' : 'No Fuse launch was retried.');
  for (const r of retried) lines.push(`  ${r.retries} retries  ${r.file}: ${r.name}`);
  const byFile = new Map();
  for (const r of rows) byFile.set(r.file, (byFile.get(r.file) ?? 0) + r.ms);
  lines.push('', 'By file:');
  for (const [file, ms] of [...byFile].sort((a, b) => b[1] - a[1])) lines.push(`  ${seconds(ms).padStart(7)}  ${file}`);
  const repeated = new Map();
  for (const r of rows) repeated.set(`${r.file}: ${r.name}`, (repeated.get(`${r.file}: ${r.name}`) ?? 0) + 1);
  const twice = [...repeated].filter(([, n]) => n > 1);
  if (twice.length) {
    lines.push('', 'Tests that ran more than once (same name):');
    for (const [name, n] of twice) lines.push(`  ${n} x  ${name}`);
  }
  const failed = rows.filter((r) => r.status === 'fail');
  if (failed.length) lines.push('', `${failed.length} failed: ${failed.map((r) => r.name).join('; ')}`);
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--reset')) {
    resetTiming();
    mkdirSync(dirname(TESTS_LOG), { recursive: true });
    writeFileSync(TESTS_LOG, '');
  } else {
    const events = readLines(TIMING_LOG);
    const tests = readLines(TESTS_LOG);
    if (!tests.length) console.log('No test log yet: run npm run test:spectrum first.');
    else console.log(report(events, tests));
  }
}
