// Runs in Fuse: npm run test:spectrum
// Calling a routine in a bank (z80/platform/bank.asm, intent/spectrum/bank-paging.md). The test
// program writes a small bank of its own into bank 0 (paging it in, copying, paging bank 7 back),
// then calls it through the stubs `BANK_ENTRY` makes, and reads what happened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { createTurrets, placeTurret, updateTurrets } from '../../js/game/turret.js';
import { createEnemyRockets } from '../../js/game/enemyrocket.js';
import { Ship } from '../../js/game/ship.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
// bank.asm only defines a macro, which has to come before its uses: the harness puts includes after the code.
const includes = ['game/constants.asm', 'game/structs.asm', 'platform/screen.asm'];
const SEEN = 0x9f00; // in bank 2, past the test program: what the routines in the bank write down
const FRAME = 70908;
const MARK = 0x42; // the byte of the bank at 0xC080, where screen B has something else

// The bank: a table of jumps, then four routines, then a byte to look at.
const source = `        ORG 0xC000
        jp t_echo                       ; 0xC000
        jp t_nothing                    ; 0xC003
        jp t_peek                       ; 0xC006
        jp t_wait                       ; 0xC009
t_echo:                                 ; writes down every register it is given, and returns others
        ld (${SEEN} + 2), bc
        ld (${SEEN} + 4), de
        ld (${SEEN} + 6), hl
        ld (${SEEN} + 8), ix
        ld (${SEEN} + 10), iy
        push af
        pop hl
        ld (${SEEN}), hl
        ld ix, 0x9ABC
        ld iy, 0xDEF0
        ld bc, 0x1122
        ld de, 0x3344
        ld hl, 0x5566
        xor a                           ; zero set, carry clear
        ld a, 0x77
        ret
t_nothing:
        ret
t_peek:                                 ; the byte at 0xC080, which is the bank's
        ld a, (0xC080)
        ret
t_wait:                                 ; HL = a counter the interrupt changes: waits for it to
        ld b, (hl)
t_again:
        ld a, (hl)
        cp b
        jr z, t_again
        ret
        DEFS 0xC080 - $, 0
        DEFB ${MARK}
`;

function assembled() {
  const folder = mkdtempSync(join(tmpdir(), 'space-miner-bank-'));
  try {
    writeFileSync(join(folder, 'bank.asm'), source);
    execFileSync('pasmo', ['--bin', 'bank.asm', 'bank.bin'], { cwd: folder, stdio: 'pipe' });
    return [...readFileSync(join(folder, 'bank.bin'))];
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const bank = assembled();
const LOCALS = 'b_data, b_over, b_echo, b_nothing, b_peek, b_wait, b_loop, b_outer, b_inner, b_direct, b_ret';

// Code that puts the bank in bank 0, and the stubs that call it. `screen` is the value of
// screen_port the game would have: the screen being shown, and the 48K ROM.
const setUp = (screen = 0x17) => `
        INCLUDE "platform/bank.asm"
        jp b_over
b_data: DEFB ${bank.join(', ')}
        BANK_ENTRY b_echo, 0, 0xC000
        BANK_ENTRY b_nothing, 0, 0xC003
        BANK_ENTRY b_peek, 0, 0xC006
        BANK_ENTRY b_wait, 0, 0xC009
b_over:
        ld a, ${screen}
        ld (screen_port), a
        ld bc, 0x7FFD
        ld a, 0x10                      ; bank 0, with the 48K ROM
        out (c), a
        ld hl, b_data
        ld de, 0xC000
        ld bc, ${bank.length}
        ldir
        ld bc, 0x7FFD
        ld a, 0x17                      ; bank 7 back
        out (c), a`;

test('a routine in a bank gets every register as given, and returns every one it sets, flags too', { skip }, async () => {
  const [seen] = await runZ80([{
    data: bank.length + 200,
    code: `        LOCAL ${LOCALS}
${setUp()}
        ld ix, 0x1357
        ld iy, 0x2468
        ld bc, 0xB1C2
        ld de, 0xD1E2
        ld a, 1
        or a
        scf                             ; carry set, zero clear
        ld a, 0x3C
        push af
        pop hl
        ld (${SEEN} + 16), hl           ; what the flags and A are going in
        ld hl, 0xF1A2
        call b_echo
        ld (${SEEN} + 22), bc
        ld (${SEEN} + 24), de
        ld (${SEEN} + 26), hl
        ld (${SEEN} + 28), ix
        ld (${SEEN} + 30), iy
        push af
        pop hl
        ld (${SEEN} + 20), hl`,
    result: [SEEN, 32],
  }], { includes });
  const word = (at) => seen[at] | (seen[at + 1] << 8);
  assert.equal(word(0), word(16), 'A and the flags arrive as they went');
  assert.equal(seen[17], 0x3c);
  assert.equal(seen[16] & 1, 1, 'the carry was set going in');
  assert.deepEqual([2, 4, 6, 8, 10].map(word), [0xb1c2, 0xd1e2, 0xf1a2, 0x1357, 0x2468], 'BC, DE, HL, IX, IY arrive');
  assert.deepEqual([22, 24, 26, 28, 30].map(word), [0x1122, 0x3344, 0x5566, 0x9abc, 0xdef0], 'and come back');
  assert.equal(seen[21], 0x77, 'A comes back');
  assert.equal(seen[20] & 0xc1, 0x40, 'the flags come back: zero set, carry clear');
});

test('while a bank is in, 0xC000 is the bank\'s; after the call screen B, the high block and screen_port are as they were', { skip }, async () => {
  const results = await runZ80([0x17, 0x1f].map((screen) => ({
    data: bank.length + 200,
    code: `        LOCAL ${LOCALS}
${setUp(screen)}
        ld a, 0x77
        ld (0xC080), a                  ; screen B has this where the bank has MARK
        ld a, 0x99
        ld (0xDB10), a                  ; and the high block this
        call b_peek
        ld (${SEEN}), a                 ; what the routine saw at 0xC080
        ld a, (0xC080)
        ld (${SEEN} + 1), a
        ld a, (0xDB10)
        ld (${SEEN} + 2), a
        ld a, (screen_port)
        ld (${SEEN} + 3), a`,
    result: [SEEN, 4],
  })), { includes });
  results.forEach(([inBank, screenB, high, port], i) => {
    const screen = [0x17, 0x1f][i];
    assert.equal(inBank, MARK, `the bank's byte is what is at 0xC080 while it is in (screen ${screen})`);
    assert.equal(screenB, 0x77, 'screen B is back');
    assert.equal(high, 0x99, 'the high block is back');
    assert.equal(port, screen, 'screen_port is as it was');
  });
});

test('a routine in a bank can run across a frame interrupt, and interrupts stay on', { skip }, async () => {
  const [seen] = await runZ80([{
    data: bank.length + 200,
    code: `        LOCAL ${LOCALS}
${setUp()}
        call screen_init                ; the frame interrupt, counting screen_ticks
        ld a, (screen_ticks)
        ld (${SEEN}), a
        ld hl, screen_ticks
        call b_wait                     ; in the bank, until the interrupt has run
        ld a, (screen_ticks)
        ld (${SEEN} + 1), a
        ld a, 0xA5
        ld (${SEEN} + 2), a             ; and it returned
        halt                            ; so the interrupt is still enabled
        ld a, (screen_ticks)
        ld (${SEEN} + 3), a`,
    result: [SEEN, 4],
  }], { includes, timeout: 60000 });
  assert.notEqual(seen[1], seen[0], 'the interrupt ran while the bank was in');
  assert.equal(seen[2], 0xa5);
  assert.notEqual(seen[3], seen[1], 'and interrupts were enabled after');
});

// Timed with the frame counter, 4,096 calls each: through the stub to a routine that only returns,
// and, as the cost to take off, straight to one in bank 2 that only returns.
test('T-states for a call through a stub', { skip }, async (t) => {
  const CALLS = 4096;
  const timed = (call) => ({
    data: bank.length + 200,
    code: `        LOCAL ${LOCALS}
${setUp()}
        jp b_loop
b_ret:  ret
b_loop:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld c, ${CALLS / 256}
b_outer:
        ld b, 0
b_inner:
        push bc
        ${call}
        pop bc
        djnz b_inner
        dec c
        jr nz, b_outer
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  });
  const [stub, direct] = await runZ80([timed('call b_nothing'), timed('call b_ret')], { includes });
  const per = (frames) => (frames * FRAME) / CALLS;
  const extra = per(stub[0]) - per(direct[0]);
  t.diagnostic(`${stub[0]} frames for ${CALLS} calls through the stub, ${direct[0]} straight: about ${extra.toFixed(0)} T-states more than a call`);
  assert.ok(extra > 0 && extra < 200, `${extra.toFixed(0)} T-states`);
});

// What budget.fuse.js and replay.fuse.js rely on: with `banks`, a test program calls the game's own bank 0
// through the game's stubs, and gets what JavaScript gets.
test('with `banks`, a test program runs a turret in the game\'s bank 0 as JavaScript does', { skip }, async () => {
  const turrets = createTurrets();
  placeTurret(turrets, 38, 80).set8(s.TURRET_TIMER, 1);
  const ship = new Ship();
  ship.relaunch();
  ship.set16(s.SHIP_X, 90 << 8);
  ship.set16(s.SHIP_Y, 80 << 8);
  const rockets = createEnemyRockets();
  const random = new Random();
  random.seed(7);
  await compareRecords([{
    name: 'it fires',
    records: {
      turrets: turrets.bytes, ship: ship.bytes, enemy_rockets: rockets.bytes, random: random.bytes,
    },
    code: (a) => `
        ld hl, ${a.turrets}
        ld ix, ${a.ship}
        ld de, ${a.enemy_rockets}
        ld bc, ${a.random}
        call turret_update_all`,
    js: (records) => {
      updateTurrets(turrets, ship, rockets, random);
      records.turrets.set(turrets.bytes);
      records.enemy_rockets.set(rockets.bytes);
      records.random.set(random.bytes);
    },
  }], {
    banks: true,
    includes: [ // as the recorded games' (replay.fuse.js): the bank's code needs much of the game
      'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/pool.asm',
      'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
      'game/ore.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm',
      'game/debris.asm', 'game/damage.asm', 'banks.asm', 'platform/bank.asm', 'platform/bank-entries.asm', 'platform/bank-entries-slow.asm', 'game/buildings-data.asm', 'game/mothership-pay.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/stats.asm',
      'game/state.asm', 'game/menu.asm', 'game/shop.asm', 'game/tally.asm', 'game/map.asm', 'game/game.asm', 'game/password.asm',
      '../tests/spectrum/game-records.asm', 'game/ship-tables.asm', // all four ships: a recording can fly any
    ],
  });
});
