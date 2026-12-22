// Runs in Fuse: npm run test:spectrum
//
// How long each update of a whole game takes on the 128K, contention included: the game's own
// update, drawing and panel, as the main loop does them, over the recorded games. An update must
// fit 141,800 T-states (two frames), or the game runs late. The slow code is at 0x6000, as in
// the game: it does not all fit in bank 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { recordCase } from '../../tools/fuse/records.js';
import { scenarios, busiest, busiestFast, busiestLate, busyLate, everyPool, playJs, NEW_GAME_SEED, keyScript, KEY_LABELS } from './recordings.js';
import { INPUT_HELD, INPUT_PRESSED } from '../../js/game/input.js';

const skip = fuseMissing || (process.env.REPLAY_JS_ONLY ? 'JavaScript only' : false);
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm',
  'game/ore.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm',
  'game/debris.asm', 'game/damage.asm', 'banks.asm', 'platform/bank.asm', 'platform/bank-entries.asm', 'platform/bank-entries-slow.asm', 'game/buildings-data.asm', 'game/mothership-pay.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/stats.asm',
  'game/state.asm', 'game/menu.asm', 'game/shop.asm', 'game/tally.asm', 'game/map.asm', 'game/game.asm', '../tests/spectrum/password-stubs.asm',
  'platform/screen.asm', 'platform/line.asm', 'platform/render.asm', 'platform/text.asm',
  'platform/font.asm', 'platform/panel.asm', 'platform/tally.asm', 'platform/draw.asm', 'platform/map.asm', 'platform/build.asm', 'platform/shop.asm', 'platform/zonescreen.asm', '../tests/spectrum/pictures.asm', 'game/readout.asm',
  '../tests/spectrum/game-records.asm', '../tests/spectrum/scout-tables.asm',
];

const SUMS = 0xdc00; // the harness's results area
const FRAME = 70908; // T-states in a frame on the 128K
const BUDGET = 2 * FRAME;
const SPIN = 35; // T-states in one turn of the counting loop below
const MOST_UPDATES = 2040; // 3 bytes each must fit one screen of results

// The real update, with the keys from memory instead of the keyboard, timed. An update starts
// just after a frame interrupt, because the swap before it returns just after one. When it is
// done, counts the frames that went by and then, to the next interrupt, turns of a loop that
// takes SPIN T-states: that is how much of the last frame was left.
async function time(start, keys, drawing) {
  const case_ = recordCase({
    records: start,
    code: (a) => `
        LOCAL r_again, r_over, r_previous, r_out, r_left, r_spin, ${KEY_LABELS}
        jp r_over
${keyScript(keys)}
r_previous: DEFB 0
r_out:      DEFW 0
r_left:     DEFW 0
r_over:
        call screen_init
        call panel_reset
        ld a, 0xFF
        ld (drawn_state), a
        ld (drawn_state + 1), a
        call r_rewind
        ld hl, ${SUMS}
        ld (r_out), hl
        ld hl, ${keys.length}
        ld (r_left), hl
        xor a
        ld (r_previous), a
        halt                            ; start of a frame
r_again:
        call r_next
        ld c, a
        ld a, (r_previous)
        cpl
        and c
        ld (${a.input + INPUT_PRESSED}), a
        ld a, c
        ld (r_previous), a
        ld (${a.input + INPUT_HELD}), a
        ld a, (screen_ticks)
        ld (H_SCRATCH), a               ; the frame count at the start
        ld bc, ${NEW_GAME_SEED}
        call game_update
${drawing ? `        call draw_screen
        ld c, 0                         ; no bar flashing
        ld hl, stats
        ld de, cargo
        call panel_update
` : ''}        ld a, (screen_ticks)
        ld b, a
        ld hl, 0
r_spin: inc hl
        ld a, (screen_ticks)
        cp b
        jr z, r_spin                    ; until the next frame begins
        ld a, (H_SCRATCH)
        ld c, a
        ld a, b
        sub c                           ; whole frames before the counting began
        ld de, (r_out)
        ld (de), a
        inc de
        ld a, l
        ld (de), a
        inc de
        ld a, h
        ld (de), a
        inc de
        ld (r_out), de
        call screen_swap
        ld hl, (r_left)
        dec hl
        ld (r_left), hl
        ld a, h
        or l
        jr nz, r_again`,
  }, { banks: true });
  const [bytes] = await runZ80([{ ...case_, result: [SUMS, keys.length * 3] }], { includes, timeout: 900000, slowBlock: true, banks: true });
  // The update began at a frame and ended at the next one after the counting: (frames + 1)
  // frames, less what the counting loop used.
  return Array.from({ length: keys.length }, (_, i) => {
    const frames = bytes[i * 3];
    const turns = bytes[i * 3 + 1] | (bytes[i * 3 + 2] << 8);
    return (frames + 1) * FRAME - turns * SPIN;
  });
}

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

function describe(context) { // for the worst few
  const [asteroids, rockets, rings, ore, laser, flashing, debris, state] = context;
  return `state ${state}, asteroids ${asteroids}, rockets ${rockets}, rings ${rings}, ore ${ore}`
    + `${laser ? ', laser on' : ''}${flashing ? ', ship flashing' : ''}${debris ? ', debris' : ''}`;
}

const stats = (taken) => {
  const sorted = [...taken].sort((a, b) => a - b);
  return {
    typical: sorted[Math.floor(sorted.length * 0.5)],
    busy: sorted[Math.floor(sorted.length * 0.95)],
    worst: sorted.at(-1),
  };
};

for (const scenario of [...scenarios, busiest, busiestFast, busiestLate, busyLate, everyPool]) {
  test(`budget: ${scenario.name}`, { skip }, async (t) => {
    const keys = scenario.keys.slice(0, MOST_UPDATES);
    const js = playJs(scenario, keys); // the same game, for what was going on
    const whole = await time(js.start, keys, true); // the game, drawing and panel
    const logic = await time(js.start, keys, false); // the game alone
    const all = stats(whole);
    const only = stats(logic);
    const over = whole.map((each, i) => [i, each]).filter(([, each]) => each > BUDGET);
    t.diagnostic(`${keys.length} updates. Whole update: typical ${all.typical}, 95% ${all.busy}, worst ${all.worst}`
      + ` T-states, ${over.length} over ${BUDGET}. Game logic alone: typical ${only.typical}, 95% ${only.busy}, worst ${only.worst}`);
    const worst = whole.map((each, i) => [i, each]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    for (const [i, each] of worst) t.diagnostic(`  update ${i}: ${each} (${describe(js.context[i])})`);
    // Which updates ran over: by the ore in the sky and whether the laser was on, with how many
    // there were of each in all.
    const bucket = (context) => `ore ${context[3] >= 5 ? '5-8' : context[3] >= 2 ? '2-4' : '0-1'}`
      + `, laser ${context[4] ? 'on' : 'off'}, ${context[1] ? 'rockets' : 'no rockets'}`;
    const groups = new Map();
    whole.forEach((each, i) => {
      if (js.context[i][7] !== 1) return; // while flying
      const key = bucket(js.context[i]);
      const group = groups.get(key) ?? { updates: 0, over: 0, total: 0 };
      group.updates++;
      group.total += each;
      if (each > BUDGET) group.over++;
      groups.set(key, group);
    });
    for (const [key, group] of [...groups].sort()) {
      t.diagnostic(`  ${key}: ${group.updates} updates, average ${Math.round(group.total / group.updates)}, ${group.over} over`);
    }
    // A new screen is drawn from scratch into each of the two buffers, so the update that opens
    // it and the next are slow, once: the first two updates, each change of state, and a building
    // going up or the map's frame moving, which draw the screen again.
    const drawn = (i) => `${js.context[i][7]} ${js.context[i][8]} ${js.context[i][9]}`;
    const opening = (i) => i < 2 || drawn(i) !== drawn(i - 1) || drawn(i - 1) !== drawn(i - 2);
    const others = over.filter(([i]) => !opening(i));
    t.diagnostic(`  ${over.length - others.length} of the ${over.length} over budget open a screen`
      + `${others.length ? `; ${others.length} do not` : ''}`);
    assert.ok(whole.every((each) => each > 0), 'every update was timed');
    if (scenario.fits !== false) {
      // `occasional`: a few updates of a busy moment may go over (the ship remodel's extra lines did this),
      // and no more than the number recorded with the scenario.
      const allowed = scenario.occasional ?? 0;
      assert.ok(others.length <= allowed, `only opening a screen may go over budget, not ${others.map(([i]) => i)}`);
    }
    if (scenario.fits !== false) assert.ok(all.typical <= BUDGET, `the typical update takes ${all.typical}`);
  });
}
