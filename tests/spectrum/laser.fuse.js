// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Laser } from '../../js/game/laser.js';
import { Ship } from '../../js/game/ship.js';
import * as s from '../../js/game/structs.js';
import {
  ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_LASER,
} from '../../js/game/input.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/input.asm', 'game/tables.asm',
  'game/laser.asm',
];

function ship(x, y, angle, active = true) {
  const record = new Ship();
  record.reset();
  record.set16(s.SHIP_X, x << 8 | 0x40);
  record.set16(s.SHIP_Y, y << 8 | 0x40);
  record.set8(s.SHIP_ANGLE, angle);
  record.set8(s.SHIP_FLAGS, active ? 1 : 0);
  return record.bytes;
}

// One update for each pair of bytes in `steps`: the keys held, then the keys that went down.
function run(name, steps, craft, laser = new Uint8Array(s.LASER_SIZE)) {
  return {
    name,
    records: { laser, craft, steps: Uint8Array.from(steps.flat()), keys: new Uint8Array(s.INPUT_SIZE) },
    code: (at) => `
        LOCAL t_next
        ld hl, ${at.steps}
        ld a, ${steps.length}
t_next:
        push af
        ld de, ${at.keys}
        ldi
        ldi
        push hl
        ld ix, ${at.laser}
        ld hl, ${at.keys}
        ld de, ${at.craft}
        call laser_update
        pop hl
        pop af
        dec a
        jr nz, t_next`,
    js: (records) => {
      const one = new Laser(records.laser, 0);
      const flyer = new Ship(records.craft, 0);
      for (let i = 0; i < steps.length; i++) {
        const [held, pressed] = steps[i];
        one.update({ isHeld: (a) => (held & a) !== 0, wasPressed: (a) => (pressed & a) !== 0 }, flyer);
      }
    },
  };
}

const KEYS = [ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT];
const SWITCH = [ACTION_LASER, ACTION_LASER];

test('the first mark appears ahead of the ship, at every angle and near every edge', { skip }, async () => {
  const places = [[128, 80], [2, 1], [250, 158], [100, 3], [5, 157]];
  const cases = [];
  for (const [x, y] of places) {
    for (let angle = 0; angle < 32; angle++) cases.push(run(`${x}, ${y}, angle ${angle}`, [SWITCH], ship(x, y, angle)));
  }
  await compareRecords(cases, { includes });
});

test('the cursor moves, wraps at every edge and is kept when the laser is off', { skip }, async () => {
  let seed = 12345;
  const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  const cases = [];
  for (let c = 0; c < 8; c++) {
    const steps = [SWITCH];
    for (let i = 0; i < 150; i++) {
      let held = 0;
      for (const key of KEYS) if (random(3) === 0) held |= key;
      steps.push(random(25) === 0 ? [held | ACTION_LASER, ACTION_LASER] : [held, 0]);
    }
    cases.push(run(`random flight ${c}`, steps, ship(random(256), random(160), random(32))));
  }
  // Straight to each edge and over it.
  for (const key of KEYS) {
    cases.push(run(`holding ${key}`, [SWITCH, ...Array(70).fill([key, 0])], ship(200, 100, 3)));
  }
  await compareRecords(cases, { includes });
});

test('a destroyed ship leaves the laser alone', { skip }, async () => {
  const on = Uint8Array.of(3, 50, 60, 0);
  await compareRecords([
    run('key pressed', [SWITCH, [ACTION_LEFT, 0]], ship(128, 80, 0, false), on.slice()),
    run('first press', [SWITCH], ship(128, 80, 0, false)),
  ], { includes });
});
