import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import * as constants from '../js/game/constants.js';
import { MAX_TINTS } from '../js/platform/screen.js';
import {
  build, SLOW_START, SLOW_LIMIT, CODE_START, CODE_LIMIT,
} from '../tools/build-spectrum.js';

const skip = spawnSync('pasmo').error ? 'pasmo is not installed' : false;

test('Z80 and JavaScript constants match', () => {
  const asm = readFileSync(new URL('../z80/game/constants.asm', import.meta.url), 'utf8');
  const equs = Object.fromEntries(
    [...asm.matchAll(/^(\w+)\s+EQU\s+(0x[0-9A-Fa-f]+|\d+)/gm)].map(([, name, value]) => [name, Number(value)]),
  );
  assert.deepEqual(equs, { ...constants });
});

// Builds into a temporary folder, and hands `check` the sizes, the tape and the symbols.
function built(check) {
  const dir = mkdtempSync(join(tmpdir(), 'space-miner-'));
  try {
    const sizes = build(dir);
    const symbols = readFileSync(join(dir, 'space_miner.sym'), 'utf8');
    const symbol = (name) => parseInt(symbols.match(new RegExp(`^${name}\\s+EQU\\s+([0-9A-F]+)H`, 'm'))[1], 16);
    check({ sizes, tape: readFileSync(join(dir, 'space_miner.tap')), symbol, dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The blocks of a .tap file, each checked against its checksum, without flag or checksum.
function blocks(tape) {
  const out = [];
  for (let at = 0; at < tape.length; at += 2 + tape.readUInt16LE(at)) {
    const bytes = tape.subarray(at + 2, at + 2 + tape.readUInt16LE(at));
    assert.equal(bytes.reduce((sum, byte) => sum ^ byte, 0), 0, `checksum of block ${out.length}`);
    out.push(bytes.subarray(1, -1));
  }
  return out;
}

test('the tape builds and each block fits its memory', { skip }, () => {
  built(({ sizes, tape, dir }) => {
    assert.ok(sizes.slow > 0 && SLOW_START + sizes.slow <= SLOW_LIMIT);
    assert.ok(sizes.fast > 0 && CODE_START + sizes.fast <= CODE_LIMIT);
    // No local folder names end up in the tape.
    // (A slash alone is just a byte of code.)
    const text = tape.toString('latin1');
    for (const folder of [homedir(), tmpdir(), dir]) assert.ok(!text.includes(folder), folder);
  });
});

test('the tape holds a loader, then the slow block, then the fast one', { skip }, () => {
  built(({ sizes, tape, symbol }) => {
    const [programHeader, program, slowHeader, slow, fastHeader, fast, ...rest] = blocks(tape);
    assert.equal(rest.length, 0);
    assert.equal(programHeader[0], 0); // a BASIC program
    assert.equal(programHeader.readUInt16LE(13), 10); // that starts itself
    for (const [header, data, start, size] of [
      [slowHeader, slow, SLOW_START, sizes.slow], [fastHeader, fast, CODE_START, sizes.fast],
    ]) {
      assert.equal(header[0], 3); // bytes
      assert.equal(header.readUInt16LE(11), size);
      assert.equal(header.readUInt16LE(13), start);
      assert.equal(data.length, size);
    }
    assert.ok(program.includes(Buffer.from(String(symbol('start')))), 'USR enters at start');
    assert.equal(symbol('frame'), CODE_START);
  });
});

test('what only runs with time to spare is in slow memory, and play is not', { skip }, () => {
  built(({ symbol }) => {
    const slow = ['start', 'screen_init', 'panel_reset', 'panel_icon', 'music_tick', 'TITLE_TUNE',
      'mothership_deliver_cargo', 'menu_update', 'render_title', 'render_mothership',
      'level_start', 'game_start', 'game_dock', 'game_launch', 'stats_reset', 'input_init',
      'tally_start', 'tally_bonus', 'tally_update', 'tally_enter', 'tally_numbers', 'tally_leave',
      'screen_clear_panel'];
    for (const name of slow) {
      assert.ok(symbol(name) >= SLOW_START && symbol(name) < SLOW_LIMIT, name);
    }
    const fast = ['frame', 'game_update', 'game_clear_space', 'draw_screen', 'screen_isr',
      'screen_swap', 'line_draw', 'panel_update', 'level_still_needed', 'level_wave_size',
      'events_update', 'effects_update', 'sound_flush', 'SIN_TABLE'];
    for (const name of fast) assert.ok(symbol(name) >= CODE_START, name);
  });
});

test('the empty buffers sit clear of the interrupt jump, its table and the code', { skip }, () => {
  built(({ symbol }) => {
    const buffers = [
      ['tint_list_40', 1 + MAX_TINTS * 2], ['screen_rows', 320],
    ].map(([name, size]) => [symbol(name), symbol(name) + size, name]);
    const taken = [[0xbbbb, 0xbbbe, 'jump'], [0xbd00, 0xbe01, 'table'], ...buffers]
      .sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < taken.length; i++) {
      assert.ok(taken[i][0] >= CODE_LIMIT, taken[i][2]);
      if (i) assert.ok(taken[i][0] >= taken[i - 1][1], `${taken[i][2]} overlaps ${taken[i - 1][2]}`);
    }
  });
});
