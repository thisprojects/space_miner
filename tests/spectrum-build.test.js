import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import * as constants from '../js/game/constants.js';
import { MAX_TINTS } from '../js/platform/screen.js';
import {
  build, SLOW_START, SLOW_LIMIT, CODE_START, CODE_LIMIT, HIGH_START, HIGH_LIMIT, BANK_START,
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
function built(check, options) {
  const dir = mkdtempSync(join(tmpdir(), 'space-miner-'));
  try {
    const sizes = build(dir, options);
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
    assert.ok(sizes.high > 0 && HIGH_START + sizes.high <= HIGH_LIMIT);
    // No local folder names end up in the tape.
    // (A slash alone is just a byte of code.)
    const text = tape.toString('latin1');
    for (const folder of [homedir(), tmpdir(), dir]) assert.ok(!text.includes(folder), folder);
  });
});

test('the tape holds a loader, then the slow, fast, bank 0 and high blocks', { skip }, () => {
  built(({ sizes, tape, symbol }) => {
    const [programHeader, program, slowHeader, slow, fastHeader, fast, bankHeader, bank, highHeader, high, ...rest] = blocks(tape);
    assert.equal(rest.length, 0);
    assert.equal(programHeader[0], 0); // a BASIC program
    assert.equal(programHeader.readUInt16LE(13), 10); // that starts itself
    for (const [header, data, start, size] of [
      [slowHeader, slow, SLOW_START, sizes.slow], [fastHeader, fast, CODE_START, sizes.fast],
      [bankHeader, bank, BANK_START, sizes.banks[0]], [highHeader, high, HIGH_START, sizes.high],
    ]) {
      assert.equal(header[0], 3); // bytes
      assert.equal(header.readUInt16LE(11), size);
      assert.equal(header.readUInt16LE(13), start);
      assert.equal(data.length, size);
    }
    assert.ok(program.includes(Buffer.from(String(symbol('start')))), 'USR enters at start');
    assert.equal(symbol('frame'), CODE_START);
    // The loader pages bank 7 in (POKE 23388,23: OUT 32765,23) before the third LOAD.
    const out = program.indexOf(0xdf);
    assert.ok(out > 0 && program.includes(Buffer.from('32765')) && program.includes(Buffer.from('23388')) && program.includes(Buffer.from('23')), 'OUT 32765,23');
    assert.ok(program.lastIndexOf(0xef) > out, 'the high block loads after the OUT');
  });
});

test('what only runs with time to spare is in slow memory, and play is not', { skip }, () => {
  built(({ symbol }) => {
    const slow = ['start', 'screen_init', 'panel_reset', 'panel_icon', 'music_tick', 'TITLE_TUNE',
      'mothership_deliver_cargo', 'menu_update', 'render_title', 'render_mothership',
      'level_start', 'game_start', 'game_dock', 'game_launch', 'stats_reset', 'input_init',
      'tally_start', 'tally_bonus', 'tally_update', 'tally_enter', 'tally_numbers', 'tally_leave',
      'screen_clear_panel'];
    const high = ['SHIP_OUTLINES', 'SHIP_TYPE_TABLE'];
    for (const name of slow) {
      assert.ok(symbol(name) >= SLOW_START && symbol(name) < SLOW_LIMIT, name);
    }
    for (const name of high) {
      assert.ok(symbol(name) >= HIGH_START && symbol(name) < HIGH_LIMIT, name);
    }
    // Screen B (0xC000-0xDAFF) is never overwritten by the block.
    assert.ok(symbol('HIGH_END') > HIGH_START);
    const fast = ['frame', 'game_update', 'game_clear_space', 'draw_screen', 'screen_isr',
      'screen_swap', 'line_draw', 'panel_update', 'level_still_needed', 'level_wave_size',
      'events_update', 'effects_update', 'sound_flush', 'SIN_TABLE'];
    for (const name of fast) assert.ok(symbol(name) >= CODE_START, name);
  });
});

test('the empty buffers sit clear of the interrupt jump, its table and the code', { skip }, () => {
  built(({ symbol }) => {
    const buffers = [
      ['screen_rows', 320],
    ].map(([name, size]) => [symbol(name), symbol(name) + size, name]);
    const taken = [[0xbbbb, 0xbbbe, 'jump'], [0xbd00, 0xbe01, 'table'], ...buffers]
      .sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < taken.length; i++) {
      assert.ok(taken[i][0] >= CODE_LIMIT, taken[i][2]);
      if (i) assert.ok(taken[i][0] >= taken[i - 1][1], `${taken[i][2]} overlaps ${taken[i - 1][2]}`);
    }
  });
});

// ---- Banks (intent/spectrum/bank-loader.md) ----------------------------------------------------

// A folder of bank files and an entries file, made for one test. `banks` is { number: source }.
function withBanks(banks, entries, work) {
  const dir = mkdtempSync(join(tmpdir(), 'space-miner-banks-'));
  try {
    const folder = join(dir, 'banks');
    mkdirSync(folder);
    for (const [number, source] of Object.entries(banks)) writeFileSync(join(folder, `bank${number}.asm`), source);
    writeFileSync(join(dir, 'banks.asm'), entries);
    return work({ banks: folder, entries: join(dir, 'banks.asm') });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Two routines, entered through a table; the second uses a symbol of the main program.
const bank0 = `        ORG 0xC000
        INCLUDE "main-symbols.asm"
        jp test_one
        jp test_two
test_one:
        ld a, 42
        ret
test_two:
        ld hl, SIN_TABLE
        ld a, ANGLE_STEPS
        ret
`;
const entries = `TEST_ONE_AT         EQU 0xC000      ; bank 0
TEST_TWO_AT         EQU 0xC003      ; bank 0
`;

test('with no bank files the tape and the report are as before: three blocks', { skip }, () => {
  withBanks({}, '; none\n', (options) => {
    built(({ sizes, tape }) => {
      assert.deepEqual(sizes.banks, {});
      assert.equal(blocks(tape).length, 8); // loader and three blocks, each with its header
    }, options);
  });
});

test('a bank file gets a block at 0xC000, before the high block, and a loader line that pages it in', { skip }, () => {
  withBanks({ 0: bank0 }, entries, (options) => {
    built(({ sizes, tape, symbol }) => {
      const [, program, , , , , bankHeader, bankData, highHeader, , ...rest] = blocks(tape);
      assert.equal(rest.length, 0);
      assert.deepEqual(Object.keys(sizes.banks), ['0']);
      assert.equal(bankHeader[0], 3); // bytes
      assert.equal(bankHeader.readUInt16LE(13), BANK_START);
      assert.equal(bankHeader.readUInt16LE(11), sizes.banks[0]);
      assert.equal(bankData.length, sizes.banks[0]);
      assert.equal(bankData[0], 0xc3, 'the table starts with a jump');
      assert.equal(highHeader.readUInt16LE(13), HIGH_START);
      // POKE 23388,16: OUT 32765,16 for bank 0, then the same with 23 for bank 7, and the LOAD after each.
      const text = program.toString('latin1');
      const [bank0Line, bank7Line] = ['16', '23'].map((value) => text.search(new RegExp(`\\xf423388\\x0e[\\s\\S]{5},${value}\\x0e[\\s\\S]{5}:\\xdf32765\\x0e[\\s\\S]{5},${value}\\x0e[\\s\\S]{5}:\\xef""\\xaf`)));
      assert.ok(bank0Line > 0, 'bank 0 is paged in');
      assert.ok(bank7Line > bank0Line, 'and bank 7 last');
      assert.ok(program.includes(Buffer.from(String(symbol('start')))), 'USR enters at start');
    }, options);
  });
});

test('the banks are loaded in the order 0, 4, 6, and an unused one has no block', { skip }, () => {
  const small = (label) => `        ORG 0xC000\n        INCLUDE "main-symbols.asm"\n        jp ${label}\n${label}: ret\n`;
  withBanks({ 6: small('six'), 0: small('zero') }, '; none\n', (options) => {
    built(({ sizes, tape }) => {
      assert.deepEqual(Object.keys(sizes.banks), ['0', '6']);
      const headers = blocks(tape).filter((block) => block.length === 17 && block[0] === 3);
      assert.deepEqual(headers.map((header) => header.readUInt16LE(13)), [SLOW_START, CODE_START, BANK_START, BANK_START, HIGH_START]);
      assert.deepEqual(headers.slice(2, 4).map((header) => header.subarray(1, 11).toString().trim()), ['bank0', 'bank6']);
    }, options);
  });
});

test('a bank over 16,384 bytes fails the build, and names the bank', { skip }, () => {
  withBanks({ 4: '        ORG 0xC000\n        DEFS 16385, 0\n' }, '; none\n', (options) => {
    assert.throws(() => built(() => {}, options), /bank 4 is more than 16,384 bytes/);
  });
});

test('a bank of exactly 16,384 bytes is accepted', { skip }, () => {
  withBanks({ 4: '        ORG 0xC000\n        DEFS 16384, 0\n' }, '; none\n', (options) => {
    built(({ sizes }) => assert.equal(sizes.banks[4], 16384), options);
  });
});

test('an entry that is not a jump to its routine fails the build, naming it', { skip }, () => {
  withBanks({ 0: bank0 }, 'TEST_ONE_AT         EQU 0xC000      ; bank 0\nTEST_TWO_AT         EQU 0xC006      ; bank 0\n', (options) => {
    assert.throws(() => built(() => {}, options), /TEST_TWO_AT .* is not a jump to test_two/);
  });
  withBanks({ 0: bank0 }, 'TEST_TWO_AT         EQU 0xC000      ; bank 0\n', (options) => {
    assert.throws(() => built(() => {}, options), /TEST_TWO_AT .* is not a jump to test_two/);
  });
});

test('an entry for a bank with no file, or for a bank that cannot hold code, fails the build', { skip }, () => {
  withBanks({}, 'TEST_ONE_AT         EQU 0xC000      ; bank 4\n', (options) => {
    assert.throws(() => built(() => {}, options), /bank 4, which has no file/);
  });
  withBanks({}, 'TEST_ONE_AT         EQU 0xC000      ; bank 1\n', (options) => {
    assert.throws(() => built(() => {}, options), /bank 1: only 0, 4, 6/);
  });
});

test('a bank that uses a name the main program lacks fails the build, naming the bank', { skip }, () => {
  withBanks({ 0: '        ORG 0xC000\n        INCLUDE "main-symbols.asm"\n        ld hl, NO_SUCH_THING\n' }, '; none\n', (options) => {
    assert.throws(() => built(() => {}, options), /bank 0 did not assemble/);
  });
});

test('no code in a bank draws or reaches for the screens or the high block', () => {
  const root = new URL('../z80/', import.meta.url);
  const code = (path) => readFileSync(new URL(path, root), 'utf8').replace(/;.*$/gm, '');
  const banked = readdirSync(new URL('banks/', root)).filter((name) => name.endsWith('.asm')).map((name) => `banks/${name}`);
  assert.ok(banked.length > 0);
  for (let at = 0; at < banked.length; at++) {
    const text = code(banked[at]);
    assert.doesNotMatch(text, /\b(draw_|render_|screen_|HIGH_START)|\b0x[C-F][0-9A-F]{3}\b(?<!ORG 0xC000)/i, banked[at]);
    for (const [, file] of text.matchAll(/INCLUDE\s+"([^"]+)"/g)) if (file !== 'main-symbols.asm') banked.push(file);
  }
});

test('the game has its enemy rockets in bank 0, and a stub for them in bank 2', { skip }, () => {
  built(({ dir, sizes, symbol }) => {
    assert.deepEqual(Object.keys(sizes.banks), ['0']);
    assert.ok(symbol('enemyrocket_update_all') < CODE_LIMIT, 'the stub');
    assert.doesNotMatch(readFileSync(join(dir, 'main-symbols.asm'), 'utf8'), /^enemyrocket_update_all\s/m);
    assert.match(readFileSync(join(dir, 'bank0.sym'), 'utf8'), /^enemyrocket_update_all\s+EQU 0?C/m);
    for (const name of ['buildings_update', 'mothership_deliver_cargo']) {
      assert.ok(symbol(name) < CODE_START, `${name}'s stub is in the slow block`);
      assert.match(readFileSync(join(dir, 'bank0.sym'), 'utf8'), new RegExp(`^${name}\\s+EQU 0?C`, 'm'));
    }
  });
});

test('the symbols a bank gets are the main program\'s real names, each once', { skip }, () => {
  built(({ dir }) => {
    const lines = readFileSync(join(dir, 'main-symbols.asm'), 'utf8').trim().split('\n');
    const names = lines.map((line) => line.split(/\s+/)[0]);
    assert.equal(new Set(names).size, names.length, 'no name twice');
    assert.ok(names.every((name) => /^[A-Za-z_]\w*$/.test(name)), 'no numbered local labels');
    assert.ok(names.includes('collision_near') && names.includes('SIN_TABLE') && names.includes('ANGLE_STEPS') && names.includes('rockets'));
    assert.ok(lines.some((line) => line.startsWith('collision_near')));
  });
});
