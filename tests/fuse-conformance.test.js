// The rules every Fuse test follows (intent/foundation/testing.md): it goes through the harness, which times its work,
// it is skipped where Fuse is missing, and it never starts Fuse itself. No Fuse is run here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('./spectrum/', import.meta.url));
const read = (path) => readFileSync(path, 'utf8');
const fuseTests = readdirSync(folder).filter((name) => name.endsWith('.fuse.js'));
const harnessText = read(fileURLToPath(new URL('../tools/fuse/harness.js', import.meta.url)));

// The files a test file imports from its own folder or tools/fuse, followed, so that "goes through the harness" can be
// checked for a file that uses it by way of screens.js or records.js.
function reaches(name, seen = new Set()) {
  if (seen.has(name)) return false;
  seen.add(name);
  const text = read(name.startsWith('/') ? name : `${folder}${name}`);
  if (/from '(\.\.\/)+tools\/fuse\/harness\.js'/.test(text)) return true;
  if (/from '(\.\.\/)+tools\/fuse\/records\.js'/.test(text)) return true; // which calls the harness
  return [...text.matchAll(/from '\.\/([\w-]+\.js)'/g)].some(([, next]) => reaches(next, seen));
}

test('there are Fuse tests to check', () => {
  assert.ok(fuseTests.length > 20);
});

test('every Fuse test file reaches the harness, and does not start Fuse itself', () => {
  for (const name of fuseTests) {
    const text = read(`${folder}${name}`);
    assert.ok(reaches(name), `${name} must run Z80 through tools/fuse (runZ80, runTape, compareRecords): that is what logs its time`);
    assert.ok(!/\bspawn\(|Fuse\.app|screencapture|caffeinate/.test(text), `${name} must not start or capture Fuse itself`);
  }
});

test('every test that runs Fuse is skipped where Fuse is missing', () => {
  for (const name of fuseTests) {
    const text = read(`${folder}${name}`);
    const uses = /\b(runZ80|runTape|compareRecords|compareScreens|recordCase|played|timeRoutine)\b/.test(text);
    if (!uses) continue;
    assert.match(text, /fuseMissing/, `${name} must take its skip from fuseMissing`);
    for (const [line] of text.matchAll(/^\s*test\(.*async.*$/gm)) {
      assert.ok(/\{ skip \}|\{ skip,/.test(line), `${name}: ${line.trim().slice(0, 70)} needs { skip }`);
    }
  }
});

test('the harness logs the work that costs time, and the package runs the timing reporter', () => {
  for (const part of ["timed('runZ80'", "timed('runTape'", "logTiming('fuse'", "timed('pasmo'", "timed('swiftc'"]) {
    assert.ok(harnessText.includes(part), `tools/fuse/harness.js must keep ${part}`);
  }
  const scripts = JSON.parse(read(fileURLToPath(new URL('../package.json', import.meta.url)))).scripts;
  assert.match(scripts['test:spectrum'], /timing-reporter\.js/);
  assert.match(scripts['pretest:spectrum'], /--reset/);
  assert.ok(scripts['timing:spectrum']);
});
