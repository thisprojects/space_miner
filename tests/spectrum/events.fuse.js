// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords, layout } from '../../tools/fuse/records.js';
import { Effects } from '../../js/game/effects.js';
import { Heard, updateEvents } from '../../js/game/events.js';
import { Fleet } from '../../js/game/shiptype.js';
import { Tough } from '../../js/game/tough.js';
import { EFFECT_TABLE } from '../../js/game/tables.js';
import { Ship } from '../../js/game/ship.js';
import { Laser } from '../../js/game/laser.js';
import { Stats } from '../../js/game/stats.js';
import { State } from '../../js/game/state.js';
import { Cargo } from '../../js/game/ore.js';
import { Struct, SND_SIZE, HEARD_SIZE } from '../../js/game/structs.js';
import * as s from '../../js/game/structs.js';
import { WARNING_PERIOD, WARNING_FLASH } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/state.asm', 'game/tables.asm', 'game/pool.asm',
  'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm',
  'game/asteroid.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/effects.asm',
  'game/events.asm', '../tests/spectrum/events-records.asm',
];
const STEPS = 5;

let seed = 777;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
const pick = (list) => list[random(list.length)];

// A pool of `count` records, as the events module sees it.
const pool = (bytes, count, size) => ({
  count,
  records: Array.from({ length: count }, (_, i) => new Struct(bytes, i * size)),
});

// The game's records, by name, as random as an update could leave them.
function records() {
  const r = {
    state: new Uint8Array(s.STATE_SIZE),
    ship: new Uint8Array(s.SHIP_SIZE),
    laser: new Uint8Array(s.LASER_SIZE),
    stats: new Uint8Array(s.STATS_SIZE),
    cargo: new Uint8Array(s.CARGO_SIZE),
    rockets: new Uint8Array(2 * s.ROCKET_SIZE),
    enemy_rockets: new Uint8Array(2 * s.ENEMY_ROCKET_SIZE),
    explosions: new Uint8Array(4 * s.EXPLOSION_SIZE),
    heard: new Uint8Array(HEARD_SIZE),
    sound: new Uint8Array(SND_SIZE),
    tally: new Uint8Array(s.TALLY_SIZE),
    buildings: new Uint8Array(s.BUILD_SIZE),
    fleet: new Uint8Array(s.FLEET_SIZE),
    tough: new Uint8Array(s.TOUGH_SIZE),
    zone: new Uint8Array(s.ZONE_SIZE),
  };
  r.state[0] = random(8);
  r.buildings[s.BUILD_CURSOR] = random(6);
  r.buildings[s.BUILD_BUILT] = random(4);
  r.tally[s.TALLY_LOT] = random(2);
  r.fleet[s.FLEET_PLOUGHED] = pick([0, 1, 2, 3]);
  r.tough[s.TOUGH_ALERT] = random(2);
  r.tough[s.TOUGH_PLINK] = random(2);
  r.ship[s.SHIP_FLAGS] = pick([0, 1, 3]);
  r.ship[s.SHIP_HULL] = random(81);
  r.laser[s.LASER_FLAGS] = pick([0, 1, 3]);
  r.laser[s.LASER_X] = random(256);
  r.laser[s.LASER_Y] = random(160);
  r.stats[s.STATS_FUEL] = random(81);
  r.stats[s.STATS_COUNTDOWN] = random(6);
  r.stats[s.STATS_CREDITS] = random(256);
  for (let type = 0; type < 4; type++) {
    r.stats[s.STATS_DELIVERED + type * 2] = random(4);
    r.stats[s.STATS_REQUIRED + type * 2] = random(4);
  }
  for (let i = 0; i < r.cargo.length; i++) r.cargo[i] = random(4);
  r.rockets[0] = random(2);
  r.rockets[s.ROCKET_SIZE] = random(2);
  r.enemy_rockets[0] = random(2);
  r.enemy_rockets[s.ENEMY_ROCKET_SIZE] = random(2);
  for (let i = 0; i < 4; i++) r.explosions[i * s.EXPLOSION_SIZE] = random(2);
  const effects = new Effects(r.sound, 0);
  effects.reset();
  return r;
}

// What the JavaScript sees of those records.
function gameOf(r) {
  return {
    state: new State(r.state, 0),
    ship: new Ship(r.ship, 0),
    laser: new Laser(r.laser, 0),
    stats: new Stats(r.stats, 0),
    cargo: new Cargo(r.cargo, 0),
    tally: new Struct(r.tally, 0),
    buildings: new Struct(r.buildings, 0),
    rockets: pool(r.rockets, 2, s.ROCKET_SIZE),
    enemyRockets: pool(r.enemy_rockets, 2, s.ENEMY_ROCKET_SIZE),
    explosions: pool(r.explosions, 4, s.EXPLOSION_SIZE),
    fleet: new Fleet(r.fleet, 0),
    tough: new Tough(r.tough, 0),
  };
}

// Changes a game might make between updates: [record, offset, value].
function change() {
  return pick([
    ['state', 0, random(8)],
    ['buildings', s.BUILD_CURSOR, random(6)],
    ['buildings', s.BUILD_BUILT, random(4)],
    ['tally', s.TALLY_LOT, random(2)],
    ['ship', s.SHIP_FLAGS, pick([0, 1, 3])],
    ['ship', s.SHIP_HULL, random(81)],
    ['laser', s.LASER_FLAGS, pick([0, 1, 3])],
    ['laser', s.LASER_X, random(256)],
    ['stats', s.STATS_FUEL, random(81)],
    ['stats', s.STATS_COUNTDOWN, random(6)],
    ['stats', s.STATS_CREDITS, random(256)],
    ['cargo', random(8), random(3)],
    ['rockets', pick([0, s.ROCKET_SIZE]), random(2)],
    ['enemy_rockets', pick([0, s.ENEMY_ROCKET_SIZE]), random(2)],
    ['explosions', random(4) * s.EXPLOSION_SIZE, random(2)],
    ['fleet', s.FLEET_PLOUGHED, pick([0, 1, 2, 3])],
    ['tough', s.TOUGH_ALERT, random(2)],
    ['tough', s.TOUGH_PLINK, random(2)],
  ]);
}

function run(name) {
  const r = records();
  // The snapshot of the game as it is at the start, as the last update would have left it.
  const first = new Heard(r.heard, 0);
  updateEvents(first, new Effects(new Uint8Array(SND_SIZE), 0), EFFECT_TABLE, gameOf(r));
  // Anywhere in the 10 seconds between warnings, and often where something happens.
  const flashEnds = WARNING_PERIOD - WARNING_FLASH;
  r.heard[s.HEARD_WARN_TIMER] = pick([0, 1, 2, random(WARNING_PERIOD + 1), flashEnds + 1,
    flashEnds + 2, flashEnds + 9, flashEnds + 10, WARNING_PERIOD]);
  const steps = Array.from({ length: STEPS }, () => (
    Array.from({ length: 1 + random(3) }, change)));
  return {
    name,
    records: { ...r, log: new Uint8Array(STEPS * SND_SIZE) },
    code: (at) => `
${steps.map((list, i) => `${list.map(([n, offset, value]) => `
        ld a, ${value}
        ld (${at[n] + offset}), a`).join('')}
        call events_update
        ld hl, sound
        ld de, EFFECT_TABLE
        call effects_update
        ld hl, sound
        ld de, ${at.log + i * SND_SIZE}
        ld bc, ${SND_SIZE}
        ldir`).join('\n')}`,
    js: (rec) => {
      const game = gameOf(rec);
      const heard = new Heard(rec.heard, 0);
      const effects = new Effects(rec.sound, 0);
      steps.forEach((list, i) => {
        for (const [n, offset, value] of list) rec[n][offset] = value;
        updateEvents(heard, effects, EFFECT_TABLE, game);
        effects.update(EFFECT_TABLE);
        rec.log.set(rec.sound, i * SND_SIZE);
      });
    },
  };
}

test('the sound events match JavaScript over many random updates', { skip }, async () => {
  const cases = [];
  for (let i = 0; i < 60; i++) cases.push(run(`random game ${i}`));
  await compareRecords(cases, { includes });
});

test('the records are where events-records.asm says', () => {
  const r = records();
  const { at } = layout({ ...r, log: new Uint8Array(STEPS * SND_SIZE) });
  const file = readFileSync(new URL('./events-records.asm', import.meta.url), 'utf8');
  for (const [name, address] of Object.entries(at)) {
    const label = name === 'log' ? 'effect_log' : name;
    const line = file.split('\n').find((l) => l.startsWith(`${label} `));
    assert.equal(Number(line.split('EQU')[1].trim()), address, name);
  }
});

test('T-states for the events, the effects player and the chip write in one update', { skip }, async (t) => {
  const REPEATS = 300;
  const FRAME_T_STATES = 70908;
  const base = records();
  const set = (name, offset, value) => { base[name][offset] = value; };
  set('state', 0, 1); // playing
  set('ship', s.SHIP_FLAGS, 1);
  set('ship', s.SHIP_HULL, 80);
  set('stats', s.STATS_FUEL, 80);
  for (const name of ['laser', 'cargo', 'rockets', 'explosions']) base[name].fill(0);
  const busy = records();
  for (const [name, bytes] of Object.entries(base)) busy[name].set(bytes);
  busy.ship[s.SHIP_FLAGS] = 3; // thrusting
  busy.ship[s.SHIP_HULL] = 10; // low
  busy.stats[s.STATS_FUEL] = 5; // low
  busy.laser[s.LASER_FLAGS] = 1;
  busy.rockets[0] = 1;
  busy.rockets[s.ROCKET_SIZE] = 1;
  busy.explosions[0] = 1;
  const heard = (r) => {
    const h = new Heard(r.heard, 0);
    updateEvents(h, new Effects(new Uint8Array(SND_SIZE), 0), EFFECT_TABLE, gameOf(r));
  };
  heard(base);
  heard(busy);
  const order = ['state', 'ship', 'laser', 'stats', 'cargo', 'rockets', 'explosions', 'heard', 'sound'];
  const time = async (r, calls) => {
    const data = order.flatMap((name) => [...r[name]]);
    const [frames] = (await runZ80([{
      code: `        LOCAL again, data, over
        call screen_init
        ld hl, data
        ld de, 0xF500
        ld bc, ${data.length}
        ldir
        jp over
data:
        DEFB ${data.join(', ')}
over:
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld bc, ${REPEATS}
again:  push bc
${calls}
        pop bc
        dec bc
        ld a, b
        or c
        jr nz, again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
      result: ['H_SCRATCH', 1],
      data: data.length,
    }], { includes: [...includes, 'platform/screen.asm', 'platform/line.asm', 'platform/sound.asm'] }))[0];
    return (frames * FRAME_T_STATES) / REPEATS;
  };
  const all = `        call events_update
        ld hl, sound
        ld de, EFFECT_TABLE
        call effects_update
        ld hl, sound + ${s.SND_REGS}
        call sound_flush`;
  const nothing = await time(base, '');
  const quiet = (await time(base, all)) - nothing;
  const loud = (await time(busy, all)) - nothing;
  t.diagnostic(`sound in one update: ${Math.round(quiet)} T-states when nothing happens, `
    + `${Math.round(loud)} with the engine, the warning and more (`
    + `${((loud / (2 * FRAME_T_STATES)) * 100).toFixed(1)}% of an update)`);
  assert.ok(quiet > 0 && loud > quiet);
});
