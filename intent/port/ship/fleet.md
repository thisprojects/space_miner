# The fleet: port

Status: done
Depends on: ship/fleet, port/ship/movement, port/ship/harm, port/ore/collection, spectrum/slow-ram
Estimated size: 600 lines (about 250 of them Z80, the rest tests and docs)

## Intent
The four ships fly on the Spectrum as they do in the browser: they turn, thrust, burn fuel and pick up
ore as their type says, and the outline drawn is theirs. Only the figures and the loading come over
here; the plough and the rockets are parts 2 and 3.

## Scope
- In: `SHIP_TYPE_TABLE`, `SHIP_OUTLINES` and the Z80 `shiptype` module (`shiptype.asm`, as JavaScript) (`FLEET_*` equates already exist
  in `structs.asm`; `SHIP_TYPE_SIZE` is 39); `fleet_reset`, `fleet_load`, `fleet_own`, `fleet_fly`;
  turning, thrust, burn and ore reach reading the fleet's figures instead of constants; the outline
  copied over `SHIP_SHAPE`; the fleet in the game records.
- Out: buying and the screen (`port/ship/shop.md`), the plough (`plough.md`), the rocket's three
  figures and the notches (`port/weapons/rocket-types.md`: the bytes are in the record and loaded, but
  nothing reads them yet).

## Behaviour
Identical to `ship/fleet.md`. In particular, a new game owns and flies the Scout, and loading a ship
changes no fuel, hull, cargo or credits.

## How it works
(Sizes below are as planned; `ship/remodel.md` made them 43 and 576 bytes and moved the tables to the high block.)
- The four type records (39 bytes each) and four outlines (320 bytes each) are generated into
  `build-tables.asm` in the slow block. Today the tables are `jsOnly` because the Fuse routine tests
  put everything in bank 2; this part removes that for the ship tables and adds an
  `IN_SLOW_RAM` section for them, so only the tape test and `tests/slow-sections.test.js` see them.
- `fleet_load` is `LDIR` of 39 bytes to `FLEET_TURN` and 320 to `SHIP_SHAPE`, called from the slow
  block (new game, the shop, launch) and never in play. About 8,000 T-states, once.
- `ship_update` reads `FLEET_TURN` (quarter steps, one byte of the ship's own turning remainder),
  `FLEET_BURN` (halves: burn 1 on every other update of thrust, 2 for the Fighter), the thrust row
  `FLEET_THRUST` (32 signed bytes by angle, so no multiply) and `ORE_COLLECT_RADIUS` becomes
  `FLEET_REACH`. The constants stay as the Scout's values for the tests that have no fleet.
- The thrust table replaces the Z80's shift-based `SHIP_THRUST_SHIFT` path: check the cost of the
  table read against the shift (a few T-states each way) and keep whichever the replays match.

## Target hardware
- Fast memory: the fleet record (45 bytes) and the code that reads it, about 150 bytes in all.
- Slow memory: 4 x 39 + 4 x 320 = about 1,440 bytes (3,200 free).
- Per update: three or four byte reads from the fleet record in place of immediates. No new loops.

## Acceptance criteria
- [x] In the Scout, all existing replays and routine tests pass unchanged.
- [x] For each of the four ships, the turning, thrust at all 32 angles, burn and reach match JavaScript
  after every update of a replay that flies it (the fleet record is compared).
- [x] Loading a ship puts its outline in `SHIP_SHAPE` and draws, erases and hits as in JavaScript.
- [x] The type tables and `fleet_load` are between `0x6000` and `0x8000`, and play never reads them.
- [x] `tests/z80-structs.test.js` and `tests/constants.test.js` still pass.

## Tests
Fuse: `fleet.fuse.js`: each ship's records after 40 updates of mixed turning and thrust against
JavaScript; the outline bytes; swapping with fuel, hull, cargo and credits untouched. A recording
that flies each ship in turn. `fleet` added to `game-records.js`.

## Documentation
`docs/spectrum.md` (the module and its routines), `docs/memory.md` (the tables leave `jsOnly`), `progress.md`.

## As built
- The module is `z80/game/shiptype.asm` (JavaScript's file name; its routines are `fleet_*`, after the class).
- The tables are in their own generated file, `z80/game/ship-tables.asm`, which `main.asm` puts in the slow
  block. Tests that include the whole game would not fit all four in bank 2, so they include
  `tests/spectrum/scout-tables.asm` (the Scout's alone, generated) and those that only need a `fleet` include
  `tests/spectrum/scout.asm`. `fleet_reset` only ever loads the Scout; a test that loads others includes the real tables.
- `game-records.js` compares the whole fleet record (it first compared only the first 41 bytes).
- The replays have a Hauler game. The Tank and Fighter have rockets the Z80 does not (part 3) and the plough (part 2), so
  their ships are tested in routine tests (`ship.fuse.js`, `fleet.fuse.js`) and not in a replay.
- Costs: 85 bytes of the fast block (13,184 used, 1,920 free) and 1,550 of the slow block (6,548 used, 1,644 free then; the tables have since moved to the high block,
  `spectrum/banked-data.md`).
- The thrust table replaced the shift in `ship_push`, which is a few T-states cheaper.
