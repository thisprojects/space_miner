# Banked data: room beyond the two blocks

Status: step 1 done. Step 2 was rewritten on 2026-12-20 as **code in banks**, in three parts: `bank-loader.md`, `bank-paging.md`, `bank-code.md` (all done on 2026-12-21; needed because bank 2 was nearly full and play code cannot go in a contended block)
Depends on: spectrum/slow-ram (done), spectrum/build (done), port/ship/fleet (the data that moves)
Estimated size: 350 lines in two steps (each reviewable on its own)

## Intent
The program has so far loaded into two blocks, bank 2 (15,104 bytes, 1,122 free) and the slow block
at `0x6000` (8,192 bytes, 1,364 free when this was written), though the 128K has 80K of other banks. Data and code that
only run with time to spare (ship outlines and figures, tables, screens, the title tune, later the
zone screens and passwords) move into extra banks, so that the ship remodel (`ship/remodel.md`) and
the shop (`port/ship/shop.md`) both fit and later features are not limited by two small blocks.

## The two steps
**Step 1: the high block (bank 7, `0xDB00-0xFFFF`, 9,472 bytes), no paging.**
Bank 7 is paged in at `0xC000` all the time, because it is the second screen: the screen takes
`0xC000-0xDAFF`, and the rest is already addressable and unused. A third tape block loads there. It is
contended like the slow block, so it holds only what is read rarely. No port writes, no interrupt
risk, and nearly as much as the first two blocks together.

**Step 2: paged banks (0, 4 and 6, 16K each, only if step 1 runs out).**
Bank 6 (say) is paged in at `0xC000` for the moment something is read from it, then bank 7 goes
back. While it is in, **everything at `0xC000` and above is hidden: screen B and the high block.**
Rules for the routine that does it (in bank 2, never in the paged area):
- Interrupts are off for the switch, and bank 7 is paged back before they are on again.
- Nothing draws while it is paged, and its caller does not touch screen B or the high block.
- It copies out and returns: the data goes to its home in bank 2 or the slow block, and nothing
  else reads the banked copy.
- Every switch is `ld a, bank | 16 (ROM) ; ld bc, 0x7FFD ; out (c), a`; the current value is kept in a
  byte, as the screen swap already does.

Step 2 as first written (a copy routine for **data**) did not help: the copy lands in bank 2, which is the block
that is full. What helps is **running code from the banks** (0, 4 and 6 are uncontended): logic that never draws,
called through a trampoline. That is `bank-loader.md` (loading and building a bank), `bank-paging.md` (the stubs and
its contract; the old data copy is kept there as a short section) and `bank-code.md` (the enemy rockets move in, as the
proof, and the turret is written there). The rest of this file is the history of the data design.

## Who would use it
No planned feature needs it. Against about 8,000 free bytes in the high block (7,000 after the
ship remodel): the zone screens are line data (about 1.8 KB for six), passwords 200 to 400 bytes of
code, the victory screen 300 bytes, turrets about 20 bytes of shape. What would: pictures stored as
bitmaps (6 KB a screen), a long title tune or several tunes, or a second set of ship tables. The
trigger is the high block under 1,500 bytes free.

## Scope
- In (step 1): a macro `IN_HIGH_RAM` / `IN_FAST_RAM` like the slow block's, in `z80/memory.asm`; a third
  block in the tape (`tools/build-spectrum.js`: the BASIC loader puts bank 7 at `0xC000` with
  `OUT 32765, 23` before it loads it); size limits and a report line for it; the first things moved
  in: the ships' tables (`ship-tables.asm`, 1,436 bytes now and about 2,460 after the remodel) and the
  title tune if it is not already slow; tests and docs.
- Out (step 1): paging, and moving code. Code that is never run in play may go there, but the first
  data is enough to show it works.
- In (step 2, later): the paging routine, its rules above, a loader block for each bank.

## Target hardware
- Speed: nothing in play reads it. Reading contended memory is slower, which only matters for the
  copy at a ship change (`fleet_load` copies 576 bytes after the remodel, once).
- The harness for the Fuse routine tests uses `0xDC00` and above for its results and screen reads
  (`tools/fuse/dump.js`, `H_SCRATCH`, `SUMS = 0xDC00`). A whole-game test with the high block loaded
  would overwrite them, so the test results move up (to `0xF800`, say), or the block is capped lower
  (`0xDB00-0xF7FF`, 8,448 bytes) until they do. Decide when building step 1.
- Routine tests keep everything in bank 2 (the macros are empty), as for the slow block, so only the
  tape test, the slow-section test and the budget test with `slowBlock` see the real layout.
- The reset, `RANDOMIZE USR`, and the 128K ROM: the loader sets bank 7 before the third `LOAD`, and
  the game sets `0x7FFD` itself at start-up, as now.

## Acceptance criteria
- [x] The tape loads three blocks in Fuse on a Spectrum 128, and the game plays as before.
- [x] The ships' tables are in the high block, `fleet_load` copies from them, and the fleet tests
  and replays pass unchanged.
- [x] The build reports all three sizes and stops if any is too big, and `slow-sections.test.js`
  checks that no section runs on into or out of another (as now).
- [x] No byte of screen B (`0xC000-0xDAFF`) is overwritten by the high block (a test on the map).
- [x] The free space of each block is in `docs/memory.md`.

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing).

## Tests
`tests/slow-sections.test.js` extended for the third block and its limits; the tape test (blocks,
addresses, checksums, the `OUT 32765, 23` in the loader); a Fuse test that a ship loaded from the high
block matches the one loaded from bank 2, for all four ships; the budget and whole-game tests with
the block loaded.

## Documentation
`docs/memory.md` (the map and section 7, which says the extra banks are the third thing to try),
`docs/spectrum.md` (the loader and macros), `CLAUDE.md` (the open question about loading banks, and the Spectrum
notes), `progress.md`.

## Open questions
- Where do the harness results go?
- Does the 128K ROM's BASIC `LOAD ""CODE` work while bank 7 is paged at `0xC000`? It should (it is
  only RAM), but check in Fuse first, before anything else is built.
- Step 2: a loader that fills banks 0, 4 and 6, or one block loaded in BASIC for each?

## As built (step 1)
- `z80/memory.asm`: `HIGH_START` 0xDB00, the `IN_HIGH_RAM` macro, and one `in_section` flag (0 fast, 1 slow, 2 high)
  in place of `in_slow`. The Fuse test programs set `HIGH_IN_SLOW`, so the contents go to the slow block (bank 7
  above 0xDC00 holds their results), or define the macro as nothing; this settled the harness question.
- `z80/main.asm`: `ship-tables.asm` is in the high block; `HIGH_END` is the end symbol. The build reports
  1,436 of 9,472 bytes. The slow block fell from 6,828 to 5,392 (2,800 free).
- `tools/build-spectrum.js`: `tape(slow, fast, high, entry)`; the loader is
  `CLEAR 24575: LOAD ""CODE: LOAD ""CODE: POKE 23388,23: OUT 32765,23: LOAD ""CODE: RANDOMIZE USR`. **The POKE
  is needed:** the 128K ROM keeps its own copy of the port in `BANKM` (23388) and writes it back after its own
  routines, which put bank 0 back and lost the block (found in Fuse, not in the build). The OUT-only loader
  loaded the block into bank 0.
- Tests: `spectrum-build.test.js` (three blocks, addresses, the loader's POKE and OUT, symbols in each block),
  `slow-sections.test.js` (the high marks), and `tape.fuse.js` (the real tape loads the block, and the end of
  each ships table is as JavaScript has it). Fuse: all 183 pass.
- Step 2, paging banks 0, 4 and 6, was built afterwards (`bank-loader.md`, `bank-paging.md`).
