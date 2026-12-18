// Runs in Fuse: npm run test:spectrum
// The fleet: a new game, loading each ship, owning and flying, against js/game/shiptype.js.
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Fleet } from '../../js/game/shiptype.js';
import { SHIP_SHAPE, MUNITIONS_STEPS } from '../../js/game/tables.js';
import { SHIP_OUTLINE_SIZE, SHIP_TYPES } from '../../js/game/constants.js';
import * as s from '../../js/game/structs.js';

const skip = fuseMissing;
// `fleet` is the record of the Scout that scout.asm defines; the cases copy their own over it.
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/ship-tables.asm',
  'game/shiptype.asm', '../tests/spectrum/scout.asm',
];
// Everything a case leaves: the fleet, the outline that drawing reads, and what a routine returned.
const COMPARED = s.FLEET_SIZE;

function fleetOf(fill) {
  const fleet = new Fleet();
  if (fill === undefined) fleet.reset();
  else fleet.bytes.fill(fill);
  return fleet;
}

// Runs `call` (Z80) and `step` (JavaScript) on a fleet starting as `fleet`, with SHIP_SHAPE as the
// Scout's first or an old one; `out` receives a result byte for a routine that returns one.
function fleetCase(name, fleet, call, step) {
  return {
    name,
    records: {
      figures: Uint8Array.from(fleet.bytes.subarray(0, COMPARED)),
      shape: new Uint8Array(SHIP_OUTLINE_SIZE).fill(0x55),
      out: new Uint8Array(1),
    },
    code: (at) => `
        ld hl, ${at.figures}
        ld de, fleet
        ld bc, ${COMPARED}
        ldir
        ld hl, ${at.shape}
        ld de, SHIP_SHAPE
        ld bc, ${SHIP_OUTLINE_SIZE}
        ldir
${call}
        ld (${at.out}), a
        ld hl, fleet
        ld de, ${at.figures}
        ld bc, ${COMPARED}
        ldir
        ld hl, SHIP_SHAPE
        ld de, ${at.shape}
        ld bc, ${SHIP_OUTLINE_SIZE}
        ldir`,
    js: (records) => {
      const made = new Fleet();
      made.bytes.set(records.figures);
      SHIP_SHAPE.set(records.shape);
      records.out[0] = step(made) ?? 0;
      records.figures.set(made.bytes.subarray(0, COMPARED));
      records.shape.set(SHIP_SHAPE.subarray(0, SHIP_OUTLINE_SIZE));
    },
  };
}

test('a new game owns and flies the Scout, whatever the fleet was', { skip }, async () => {
  await compareRecords([
    fleetCase('from nothing', fleetOf(0), '        call fleet_reset\n        xor a', (fleet) => fleet.reset()),
    fleetCase('from rubbish', fleetOf(0xaa), '        call fleet_reset\n        xor a', (fleet) => fleet.reset()),
  ], { includes });
});

test('loading each ship gives its figures and outline', { skip }, async () => {
  const cases = [];
  for (let type = 0; type < SHIP_TYPES; type++) {
    cases.push(fleetCase(`ship ${type}`, fleetOf(), `        ld a, ${type}\n        call fleet_load\n        xor a`,
      (fleet) => fleet.load(type)));
    cases.push(fleetCase(`ship ${type}, from another`, (() => { const f = fleetOf(); f.load(3 - type); return f; })(),
      `        ld a, ${type}\n        call fleet_load\n        xor a`, (fleet) => fleet.load(type)));
  }
  await compareRecords(cases, { includes });
});

test('owning and flying: only a ship that is owned can be flown', { skip }, async () => {
  const cases = [];
  for (let type = 0; type < SHIP_TYPES; type++) {
    cases.push(fleetCase(`own ${type}`, fleetOf(), `        ld a, ${type}\n        call fleet_own\n        xor a`, (fleet) => fleet.own(type)));
    const owning = fleetOf();
    owning.own(type);
    cases.push(fleetCase(`owns ${type}`, owning, `        ld a, ${type}\n        call fleet_owns`, (fleet) => (fleet.owns(type) ? 1 : 0)));
    cases.push(fleetCase(`does not own ${type}`, fleetOf(), `        ld a, ${type}\n        call fleet_owns`, (fleet) => (fleet.owns(type) ? 1 : 0)));
    // fly returns the carry: 1 when the ship was flown
    const fly = `        ld a, ${type}\n        call fleet_fly\n        ld a, 0\n        rla`;
    cases.push(fleetCase(`fly ${type} owned`, owning, fly, (fleet) => (fleet.fly(type) ? 1 : 0)));
    cases.push(fleetCase(`fly ${type} not owned`, fleetOf(), fly, (fleet) => (fleet.fly(type) ? 1 : 0)));
  }
  cases.push(fleetCase('fly a ship that does not exist', fleetOf(0xff),
    '        ld a, 4\n        call fleet_fly\n        ld a, 0\n        rla', (fleet) => (fleet.fly(4) ? 1 : 0)));
  await compareRecords(cases, { includes });
});

// The rocket's speed, range, blast size and rings from each ship's figures and each row of the
// munitions table (the notches a factory of 0 to 18 levels gives), with the caps reached.
test('each ship and munitions level gives the rocket JavaScript does', { skip }, async () => {
  const cases = [];
  for (let ship = 0; ship < SHIP_TYPES; ship++) {
    for (let levels = 0; levels <= 18; levels++) {
      const fleet = fleetOf();
      fleet.load(ship);
      fleet.setNotches(MUNITIONS_STEPS[levels * 3], MUNITIONS_STEPS[levels * 3 + 1], MUNITIONS_STEPS[levels * 3 + 2]);
      cases.push({
        name: `ship ${ship}, ${levels} levels`,
        records: { figures: Uint8Array.from(fleet.bytes), out: new Uint8Array(4) },
        code: (at) => `
        ld hl, ${at.figures}
        ld de, fleet
        ld bc, ${s.FLEET_SIZE}
        ldir
        call fleet_speed
        ld (${at.out}), a
        call fleet_range
        ld (${at.out} + 1), a
        call fleet_blast
        ld (${at.out} + 2), a
        call fleet_rings
        ld (${at.out} + 3), a`,
        js: (records) => {
          const made = new Fleet();
          made.bytes.set(records.figures);
          records.out.set([made.rocketSpeed, made.rocketRange, made.blastSize, made.rings]);
        },
      });
    }
  }
  await compareRecords(cases, { includes });
});
