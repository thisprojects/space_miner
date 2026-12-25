// The Fuse timing report (tools/fuse-timing.js): joins the harness log to the tests, and names the slow and the retried.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../tools/fuse-timing.js';

const events = [
  { at: 1000, file: 'a.fuse.js', kind: 'swiftc', ms: 900 },
  { at: 1100, file: 'a.fuse.js', kind: 'pasmo', ms: 100, cases: 3 },
  { at: 1500, file: 'a.fuse.js', kind: 'fuse', ms: 300, try: 1, outcome: 'crashed' },
  { at: 2500, file: 'a.fuse.js', kind: 'fuse', ms: 900, try: 2, outcome: 'results' },
  { at: 2500, file: 'a.fuse.js', kind: 'runZ80', ms: 2400, cases: 3, batches: 1, slowBlock: false },
  { at: 4000, file: 'b.fuse.js', kind: 'fuse', ms: 500, try: 1, outcome: 'results' },
];
const tests = [
  { kind: 'test', file: 'a.fuse.js', name: 'slow one', start: 900, at: 2600, ms: 1700, status: 'pass' },
  { kind: 'test', file: 'b.fuse.js', name: 'quick one', start: 3500, at: 4100, ms: 600, status: 'fail' },
  { kind: 'test', file: 'b.fuse.js', name: 'trivial', start: 5000, at: 5010, ms: 10, status: 'pass' },
];

test('the report puts each phase with the test it happened in', () => {
  const text = report(events, tests);
  assert.match(text, /3 tests, 2\.3s in all/);
  assert.match(text, /4\.1s from the first test's start to the last one's end/); // files run side by side
  assert.match(text, /a\.fuse\.js: slow one {2}\[swiftc 0\.9s, pasmo 0\.1s, Fuse 1\.2s in 2 launches, 3 cases\]/);
  assert.match(text, /b\.fuse\.js: quick one {2}\[swiftc 0\.0s, pasmo 0\.0s, Fuse 0\.5s in 1 launches, 0 cases\]/);
});

test('the slowest test comes first, and a retried launch is named', () => {
  const text = report(events, tests);
  assert.ok(text.indexOf('slow one') < text.indexOf('quick one'));
  assert.match(text, /1 retries {2}a\.fuse\.js: slow one/);
  assert.match(text, /1 failed: quick one/);
});

test('a test reported late is placed where its own process says it ran', () => {
  const late = { ...tests[0], start: 8900, at: 10600 }; // held back behind another file's tests
  const text = report([...events, { at: 2600, file: 'a.fuse.js', kind: 'ran', ms: 0, name: 'slow one' }], [late]);
  assert.match(text, /slow one {2}\[swiftc 0\.9s, pasmo 0\.1s, Fuse 1\.2s in 2 launches, 3 cases\]/);
});

test('with no retries it says so, and a repeated name is shown', () => {
  const clean = report([], [tests[0], { ...tests[0], start: 6000, at: 7000 }]);
  assert.match(clean, /No Fuse launch was retried/);
  assert.match(clean, /2 x {2}a\.fuse\.js: slow one/);
});
