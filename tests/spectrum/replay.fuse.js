// Runs in Fuse: npm run test:spectrum
//
// Whole games: the same recorded keys go to the JavaScript game and to the Z80 game, from the
// same records and seed, and after every update a checksum of every record must agree. Only
// game_update runs: drawing is not part of the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { recordCase, layout } from '../../tools/fuse/records.js';
import { INPUT_HELD, INPUT_PRESSED } from '../../js/game/input.js';
import * as s from '../../js/game/structs.js';
import {
  STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER,
} from '../../js/game/state.js';
import { playJs, scenarios, NEW_GAME_SEED, MOST, keyScript, KEY_LABELS } from './recordings.js';

const skip = fuseMissing || (process.env.REPLAY_JS_ONLY ? 'JavaScript only' : false);
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm',
  'game/debris.asm', 'game/damage.asm', 'banks.asm', 'platform/bank.asm', 'platform/bank-entries.asm', 'platform/bank-entries-slow.asm', 'game/buildings-data.asm', 'game/mothership-pay.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/stats.asm',
  'game/state.asm', 'game/menu.asm', 'game/shop.asm', 'game/tally.asm', 'game/map.asm', 'game/game.asm', 'game/password.asm',
  '../tests/spectrum/game-records.asm', 'game/ship-tables.asm', // all four ships: a recording can fly any
];

const SUMS = 0xdc00; // the harness's results area, so that it reads them where they are

// The same keys through the Z80 game, from the same records: returns the checksums, and the
// records at the end.
async function playZ80(start, keys) {
  const { size } = layout(start, { banks: true });
  const base = recordCase({
    records: start,
    code: (a) => `
        LOCAL r_again, r_over, r_checksum, r_sum, r_carried, r_previous, r_sums_at, r_left, ${KEY_LABELS}
        jp r_over
${keyScript(keys)}
r_previous:   DEFB 0
r_sums_at:    DEFW 0
r_left:       DEFW 0
r_checksum:                               ; BC = the sum of the sums of every record byte
        ld hl, ${a.state}
        ld de, 0
        ld bc, 0
r_sum:    ld a, (hl)
        add a, e
        ld e, a
        jr nc, r_carried
        inc d
r_carried:
        ld a, c
        add a, e
        ld c, a
        ld a, b
        adc a, d
        ld b, a
        inc hl
        ld a, l
        cp ${(a.state + size) & 0xff}
        jr nz, r_sum
        ld a, h
        cp ${(a.state + size) >> 8}
        jr nz, r_sum
        ret
r_over:
        call r_rewind
        ld hl, ${SUMS}
        ld (r_sums_at), hl
        ld hl, ${keys.length}
        ld (r_left), hl
        xor a
        ld (r_previous), a
        ld a, (${a.fleet + s.FLEET_SHIP})        ; the outline of the ship flown, which is not a record
        call fleet_load
r_again:
        call r_next
        ld c, a
        ld a, (r_previous)
        cpl
        and c
        ld (${a.input + INPUT_PRESSED}), a    ; what went down since the last update
        ld a, c
        ld (r_previous), a
        ld (${a.input + INPUT_HELD}), a
        ld bc, ${NEW_GAME_SEED}
        call game_update
        call r_checksum
        ld hl, (r_sums_at)
        ld (hl), c
        inc hl
        ld (hl), b
        inc hl
        ld (r_sums_at), hl
        ld hl, (r_left)
        dec hl
        ld (r_left), hl
        ld a, h
        or l
        jr nz, r_again`,
  }, { banks: true });
  const sumsCase = { ...base, result: [SUMS, keys.length * 2] };
  const [bytes] = await runZ80([sumsCase], { includes, timeout: 900000, banks: true });
  return Array.from({ length: keys.length }, (_, i) => bytes[i * 2] | (bytes[i * 2 + 1] << 8));
}

// Runs a scenario, and on a difference says which update and which records.
async function replay(scenario, length) {
  const keys = scenario.keys.slice(0, length);
  const js = playJs(scenario, keys);
  const z80 = await playZ80(js.start, keys);
  const first = js.sums.findIndex((sum, i) => sum !== z80[i]);
  if (first >= 0) {
    // Play on to just that update, and show the records that differ.
    const upTo = keys.slice(0, first + 1);
    const again = playJs(scenario, upTo);
    const { size } = layout(again.start, { banks: true });
    assert.fail(`${scenario.name}: the games part at update ${first} of ${keys.length} (state ${[...js.seen.states]}), ${size} bytes of records`);
  }
  return js;
}

// Where each game must have gone, or the recording no longer shows what it should.
function assertWentEverywhere({ name, states, paid, waves = 0, built = 0, ore = 6, rockets = 6, ploughs = 0, tough = 0, plinks = 0 }, seen) {
  assert.ok(seen.waves >= waves, `${name}: ${seen.waves} waves came in`);
  assert.ok(paid === 0 || seen.carried > 0, `${name}: nothing was ever carried`);
  assert.ok(seen.rockets >= rockets && seen.rings >= rockets, `${name}: rockets ${seen.rockets}, rings ${seen.rings}`);
  assert.ok(seen.toughUpdates >= tough && seen.plinks >= plinks, `${name}: tough for ${seen.toughUpdates} updates, ${seen.plinks} plinks`);
  assert.ok(seen.ploughed >= ploughs, `${name}: ploughed ${seen.ploughed} updates`);
  assert.ok(seen.ore >= ore, `${name}: ore ${seen.ore}`);
  assert.ok(seen.built >= built, `${name}: ${seen.built} levels were built`);
  assert.ok(seen.paid >= paid, `${name}: the most paid was ${seen.paid.toString(16)}`);
  assert.deepEqual([...seen.states].sort(), states, `${name}: states`);
}

for (const scenario of scenarios) {
  test(`replay: ${scenario.name}`, { skip }, async (t) => {
    assert.ok(scenario.keys.length <= MOST, `${scenario.keys.length} updates is too many for one run`);
    const seen = (await replay(scenario, scenario.keys.length)).seen;
    t.diagnostic(`${scenario.keys.length} updates; states ${[...seen.states]}, levels ${[...seen.levels]}, `
      + `rockets in flight ${seen.rockets}, rings ${seen.rings}, ore ${seen.ore}, hull hits ${seen.crashes}, waves ${seen.waves}, `
      + `bought ${seen.bought}`);
    assertWentEverywhere(scenario, seen);
  });
}
