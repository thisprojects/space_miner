import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as constants from '../js/game/constants.js';
import { build } from '../tools/build-spectrum.js';

const skip = spawnSync('pasmo').error ? 'pasmo is not installed' : false;

test('Z80 and JavaScript constants match', () => {
  const asm = readFileSync(new URL('../z80/game/constants.asm', import.meta.url), 'utf8');
  const equs = Object.fromEntries(
    [...asm.matchAll(/^(\w+)\s+EQU\s+(0x[0-9A-Fa-f]+|\d+)/gm)].map(([, name, value]) => [name, Number(value)]),
  );
  assert.deepEqual(equs, { ...constants });
});

test('the tape builds and the code fits in bank 2', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'space-miner-'));
  try {
    assert.ok(build(dir) > 0);
    assert.ok(existsSync(join(dir, 'space_miner.tap')));
    // No local folder names end up in the tape.
    assert.ok(!readFileSync(join(dir, 'space_miner.tap'), 'latin1').includes('/'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
