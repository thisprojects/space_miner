# Banked code, part 4: the buildings and mothership logic move into bank 0

Status: done (built 2026-12-21)
Depends on: spectrum/bank-code (part 3), enemies/contested-zones (parts 1 to 3)
Estimated size: about 200 lines
Next: `enemies/contested-zones.md`, part 4, which needs the slow block space

## Intent
Free slow memory, where 139 bytes are left, for the level goal and BUILD lock and their words. `z80/game/buildings.asm` (383
bytes) and `z80/game/mothership.asm` (384) draw nothing and run only at the mothership and in a new game, so they move into
bank 0 (1,047 of 16,384 bytes used). Nothing in the game changes. JavaScript has no banks and is not touched.

## Scope
- In: the two modules in `z80/banks/bank0.asm`; a stub for each routine called from outside; the data outside code reads;
  the tests that build the real bank; figures and docs.
- Out: moving anything else (the other logic in the slow block, about 900 bytes, can follow the same way if needed); any
  change to what the game does.

## Behaviour
- **Stubs are in the slow block**, not bank 2. All the callers can reach it (it is always paged in), so they cost bank 2
  nothing. They go in a file of their own, apart from `platform/bank-entries.asm`.
- **Stubs needed (12):** `mothership_deliver_cargo`, `mothership_add_ore`, `mothership_free_fuel`, `mothership_buy_fuel`,
  `mothership_buy_repair`; `buildings_reset`, `buildings_add_stock`, `buildings_total`, `buildings_paid_points`,
  `buildings_level_at`, `buildings_next`, `buildings_update`. Confirm the list when building: the build fails on a missing one.
- **Data:** `tally.asm` reads `mothership_bonus`, which would be hidden in a bank. It stays outside, in the slow block.
- **What the bank may use** (widening part 2's rule): the slow block as well as bank 2, both always paged in. Still never
  `0xC000` and above outside the bank, so no drawing and nothing from the high block. The moved code reads bank 2's records,
  `BUILD_COSTS`, `PAID_POINTS`, `ZONE_NEXT` and `ZONE_SHIP` (slow) and calls `bcd_*`, `cargo_clear`, `level_*` and
  `ship_fuel_bar`: all allowed.

## Target hardware
- **Slow block:** about 767 bytes leave and 264 bytes of stubs arrive: **about 500 freed, so about 640 free** (from 139).
- **Bank 2:** no change (139 free). **Bank 0:** about 1,810.
- **Time:** about 138 T-states a call, only at the mothership and on a new game. The mothership screen asks for building
  levels and prices while drawing, a few tens of calls, on an update that already takes longer than a frame.
- **Tape:** bank 0's block grows by about 770 bytes.

## Tests
- The routine tests keep including the modules directly, so they still prove them against JavaScript.
- The recorded games (`replay`, `budget`) use the real bank through the new stubs in place of including the modules, so
  every update of building, delivering and buying is compared through the banked code.
- The tape test checks the game on the real tape, as now.
- A Node test: no file in a bank names a drawing or screen routine or an address from `0xC000` (there already).

## Acceptance criteria
- [x] The full Fuse suite and the Node tests pass.
- [x] `main.asm` includes neither module; the build report shows bank 0 holding them.
- [x] At least 550 bytes of the slow block are free, or the report says why not.
- [x] A recorded game that delivers, builds and buys gives the same records as JavaScript through the banked code.

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing). The slow block had 639 bytes free when this was built; 180 are free now.

## Documentation
`docs/spectrum.md` (banked code: the list, the slow-block stubs and the widened rule), `docs/memory.md`, `progress.md`,
`CLAUDE.md` (layout and the bank rule).

## As built (2026-12-21)
- **Eleven stubs, not twelve**, in `platform/bank-entries-slow.asm`. `mothership_add_ore` stays out of the bank
  (`game/mothership-pay.asm`, slow block): the ore countdown calls it for every piece in a lot, and through a stub the worst
  countdown update went over the budget (146,574 T-states).
- **Data:** the countdown keeps its own 3 bytes of the bonus (`tally_mission_bonus`), so nothing outside reads the module's.
- **Tables:** `buildings.asm` had included `build-tables.asm`, which the screens read too. It and the two shared constants are now
  in `game/buildings-data.asm`, in the slow block; a bank skips it (`IN_BANK`), and test programs still get it from
  `buildings.asm`.
- **Figures:** slow block 8,053 to **7,553** (**639 free**); bank 0 1,047 to 1,825; bank 2 unchanged.
