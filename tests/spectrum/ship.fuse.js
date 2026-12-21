// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Ship } from '../../js/game/ship.js';
import { Fleet } from '../../js/game/shiptype.js';
import { Input, ACTION_UP, ACTION_LEFT, ACTION_RIGHT } from '../../js/game/input.js';
import { Random } from '../../js/game/random.js';
import * as s from '../../js/game/structs.js';
import { FUEL_MAX } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/input.asm', 'game/tables.asm',
  'game/motion.asm', 'game/ship.asm', '../tests/spectrum/scout.asm', // which defines `fleet`
];
// What game.asm needs, besides what `includes` has.
const GAME_MODULES = ['game/pool.asm', 'game/bcd.asm', 'game/random.asm', 'game/motion.asm', 'game/collision.asm', 'game/asteroid.asm', 'game/ore.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm', 'game/debris.asm', 'game/damage.asm', 'game/enemyrocket.asm', 'game/turret.asm', 'game/turret-tables.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/stats.asm', 'game/state.asm', 'game/mothership.asm', 'game/menu.asm', 'game/buildings.asm', 'game/shop.asm', 'game/input.asm', 'game/tally.asm', 'game/map.asm', 'game/game.asm', '../tests/spectrum/password-stubs.asm'].filter((name) => !includes.includes(name));

// A ship record as reset, with some fields changed.
function ship(fields = {}) {
  const record = new Ship();
  record.reset();
  for (const [offset, value, wide] of Object.values(fields)) {
    if (wide) record.set16(offset, value);
    else record.set8(offset, value);
  }
  return record.bytes;
}
const speed = (dx, dy) => ({ dx: [s.SHIP_DX, dx, 1], dy: [s.SHIP_DY, dy, 1] });
const angle = (value) => ({ angle: [s.SHIP_ANGLE, value] });

// The fleet flying the ship of type `type`.
function fleetOf(type) {
  const fleet = new Fleet();
  fleet.reset();
  fleet.own(type);
  fleet.fly(type);
  return fleet.bytes;
}

// Every ship in turn gets each of the inputs in `held`, one an update. `type` is the ship of the
// fleet that is flown (the Scout, unless given).
function fly(name, ships, held, locked = 0, type = 0) {
  const crafts = Uint8Array.from(ships.flatMap((bytes) => [...bytes]));
  return {
    name,
    records: { crafts, figures: fleetOf(type), inputs: Uint8Array.from(held.flatMap((actions) => [actions, 0])) },
    code: (at) => `
        LOCAL craft, update
        ld hl, ${at.figures}
        ld de, fleet
        ld bc, ${s.FLEET_SIZE}
        ldir
        ld ix, ${at.crafts}
        ld b, ${ships.length}
craft:  push bc
        ld hl, ${at.inputs}
        ld bc, ${held.length}
update: push bc
        push hl
        ld a, ${locked}
        call ship_update
        pop hl
        pop bc
        inc hl
        inc hl
        dec bc
        ld a, b
        or c
        jr nz, update
        ld de, ${s.SHIP_SIZE}
        add ix, de
        pop bc
        djnz craft`,
    js: (records) => {
      for (let i = 0; i < ships.length; i++) {
        const one = new Ship(records.crafts, i * s.SHIP_SIZE);
        for (let n = 0; n < held.length; n++) {
          one.update(new Input(records.inputs, n * 2), locked !== 0, new Fleet(records.figures, 0));
        }
      }
    },
  };
}

const times = (count, actions) => Array(count).fill(actions);
const ANGLES = Array.from({ length: 32 }, (_, i) => i);

test('turning and thrust at every angle match JavaScript', { skip }, async () => {
  const around = ANGLES.map((a) => ship(angle(a)));
  await compareRecords([
    fly('one push', around, [ACTION_UP]),
    fly('left, past 0', [ship()], times(33, ACTION_LEFT)),
    fly('right, past 31', [ship(angle(30))], times(3, ACTION_RIGHT)),
    fly('both ways at once', [ship(angle(5))], [ACTION_LEFT | ACTION_RIGHT]),
    fly('up to the speed limit, and on across the edges', around, times(90, ACTION_UP)),
  ], { includes });
});

test('each ship turns, thrusts and burns fuel as its figures say', { skip }, async () => {
  const around = ANGLES.map((a) => ship(angle(a)));
  const cases = [];
  for (let type = 0; type < 4; type++) {
    cases.push(
      fly(`ship ${type}: one push at every angle`, around, [ACTION_UP], 0, type),
      fly(`ship ${type}: turning left`, [ship()], times(40, ACTION_LEFT), 0, type),
      fly(`ship ${type}: turning right, with a push`, [ship(angle(9))], times(40, ACTION_RIGHT | ACTION_UP), 0, type),
      fly(`ship ${type}: both ways at once keeps the quarter steps`, [ship({ turn: [s.SHIP_TURN, 2], angle: [s.SHIP_ANGLE, 4] })],
        [ACTION_LEFT, ACTION_LEFT | ACTION_RIGHT, ACTION_RIGHT, ACTION_LEFT | ACTION_RIGHT, ACTION_LEFT], 0, type),
      fly(`ship ${type}: fuel burn, with the odd half kept`, [ship()], times(60, ACTION_UP), 0, type),
      fly(`ship ${type}: the last of the fuel`, [ship({ fuel: [s.SHIP_FUEL, 3, 1] })], times(8, ACTION_UP), 0, type),
    );
  }
  await compareRecords(cases, { includes });
});

test('drag and the limit match JavaScript', { skip }, async () => {
  const speeds = [0, 1, -1, 63, -63, 64, -64, 512, -512, 513, -513, 3000, -3000];
  const moving = speeds.map((value) => ship(speed(value, -value)));
  await compareRecords([
    fly('one update of drag', moving, [0]),
    fly('dragging to a stop', [ship(speed(512, -300))], times(400, 0)),
    fly('held to the limit while thrusting', moving, [ACTION_UP]),
  ], { includes });
});

test('the laser, an empty tank and a destroyed ship match too', { skip }, async () => {
  const keys = ACTION_UP | ACTION_LEFT;
  await compareRecords([
    fly('locked by the laser', [ship(speed(100, 50))], times(5, keys), 1),
    fly('empty tank', [ship({ fuel: [s.SHIP_FUEL, 0, 1] })], times(3, keys)),
    fly('last of the fuel', [ship({ fuel: [s.SHIP_FUEL, 2, 1] })], times(5, keys)),
    fly('counting down to safety', [ship({ safe: [s.SHIP_SAFE, 3] })], times(5, 0)),
    fly('destroyed', [ship({ flags: [s.SHIP_FLAGS, 0], dx: [s.SHIP_DX, 100, 1] })], [keys]),
  ], { includes });
});

test('a long flight with changing keys ends in the same place', { skip }, async () => {
  const random = new Random();
  let actions = 0;
  const held = Array.from({ length: 600 }, (_, i) => {
    if (i % 7 === 0) actions = random.next16() & (ACTION_UP | ACTION_LEFT | ACTION_RIGHT);
    return actions;
  });
  await compareRecords([fly('600 updates', [ship()], held)], { includes });
});

test('ship_reset gives the same record as JavaScript', { skip }, async () => {
  await compareRecords([{
    records: { ship: new Uint8Array(s.SHIP_SIZE).fill(0xaa) },
    code: (at) => `
        ld ix, ${at.ship}
        call ship_reset`,
    js: (records) => new Ship(records.ship, 0).reset(),
  }], { includes });
  assert.equal(new Ship(ship(), 0).fuel, FUEL_MAX);
});

// The loop of main.asm: it must take two frames an update, which is 25 a second.
test('flying runs at 25 updates a second', { skip }, async (t) => {
  const [[frames]] = await runZ80([{
    code: `        LOCAL again, over, craft, keys, shown, held
        jp over
craft:  DEFS ${s.SHIP_SIZE}
keys:   DEFS 2
shown:  DEFS ${s.STATS_SIZE}
held:   DEFS ${s.CARGO_SIZE}
over:
        call screen_init
        call input_init
        ld ix, craft
        call ship_reset
        ld hl, shown
        call stats_reset
        call panel_reset
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, 100
again:  push bc
        ld hl, keys
        call input_read
        ld a, ${ACTION_UP | ACTION_RIGHT}
        ld (keys), a                    ; as if held
        ld ix, craft
        ld hl, keys
        xor a
        call ship_update
        ld ix, craft
        ld hl, shown
        call game_show_ship
        call screen_erase
        ld ix, craft
        call render_ship
        ld c, 0                         ; no bar flashing
        ld hl, shown
        ld de, held
        call panel_update
        call screen_swap
        pop bc
        djnz again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  }], {
    includes: [...includes.filter((name) => !name.endsWith('scout.asm')), 'platform/screen.asm', 'platform/line.asm', 'platform/render.asm',
      'platform/input.asm', 'platform/text.asm', 'platform/font.asm', 'platform/panel.asm',
      ...GAME_MODULES, '../tests/spectrum/game-records.asm', '../tests/spectrum/scout-tables.asm'],
    slowBlock: true, // the whole game no longer fits in bank 2 with the slow code in it
  });
  t.diagnostic(`100 updates took ${frames} frames`);
  assert.equal(frames, 200);
});
