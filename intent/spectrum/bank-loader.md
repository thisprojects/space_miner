# Loading the other banks from tape

Status: draft (step 2 of `banked-data.md`; written ahead, build it with `bank-paging.md`)
Depends on: spectrum/banked-data (step 1, done: the loader and the third block)
Estimated size: 250 lines

## Intent
The tape loads data into banks 0, 4 and 6, so there is somewhere to put what does not fit the
high block, and the build says how much of each bank is used.

## Scope
- In: `tools/build-spectrum.js` builds one more block per bank that has contents; the BASIC loader
  pages each in before its `LOAD`; sizes, limits and the report line; the symbols the game needs;
  tests and docs.
- Out: using the data in play (`bank-paging.md`); a different tape format (turbo loaders, a
  separate `.tap` for the banks: not now).

## The loader
Step 1's line is `CLEAR 24575: LOAD ""CODE: LOAD ""CODE: POKE 23388,23: OUT 32765,23: LOAD ""CODE:
RANDOMIZE USR n`. With banks it is, for each bank `b` that has a block, in order 0, 4, 6:
`POKE 23388,16+b: OUT 32765,16+b: LOAD ""CODE`; **then the high block's** `23` pair and `LOAD`, so bank
7 is paged in last and is what the game finds. The `16` is the 48K ROM bit, as the `23` is. **The
POKE is required** (`BANKM`, found in step 1): without it the 128K ROM pages the old bank back.
- Each block loads at `0xC000`, at most 16,384 bytes; the build refuses more and names the bank.
- The BASIC line grows by about 30 bytes a bank. It stays one line (below 64K); the header's
  length is computed as now.
- Tape time grows with the data: 16K of data is about 100 seconds at 1,500 baud. The title does
  not show until it has loaded, as now. Compression is not planned (it would need a decompressor in
  play-time memory); say so in the report so it is a choice, not a surprise.

## Building the banks
- The data for a bank is in `z80/banks/bank0.asm`, `bank4.asm`, `bank6.asm` (any may be missing).
  Each is assembled alone, `ORG 0xC000`, with `pasmo --bin`, **before** `main.asm`; it may use
  `game/constants.asm` and the generated tables but not routines in the game.
- The build writes `build/banks.asm`, with an `EQU` for each label the game reads, as the bank
  and offset: `NAME_BANK` (0, 4 or 6) and `NAME` (the address in the window, `0xC000` and up).
  `main.asm` includes it (`INCLUDE` of an empty file when no bank has anything yet), so nothing
  in play has to change when there are no banks, and the Fuse routine tests, which do not
  include it, never see it.
- A label is passed to `bank_copy` as `ld a, NAME_BANK`, `ld hl, NAME`.
- Generated tables that go in a bank say so in `tools/tables.js` (`bank: 0`, beside `slow: true`); the
  generator writes them to the right file. (Nothing is moved by this intent.)
- The Fuse routine tests keep every table in bank 2 (a generated test file as for the scout tables),
  so `bank_copy` is tested alone (`bank-paging.md`) and the real banks by the tape test.

## Acceptance criteria
- [ ] With no bank files, the tape and the build report are as they are now (three blocks).
- [ ] With a test bank file the tape has a block for it, its header's address is `0xC000`, and the
  loader line has the matching `POKE` and `OUT`, with bank 7's last.
- [ ] A bank over 16,384 bytes fails the build, naming the bank.
- [ ] The Fuse tape test loads a test bank and a patch checks bytes in it after paging it in with
  `bank_copy`, and that bank 7 and the high block are intact afterwards.
- [ ] The build prints the size of each bank.

## Tests
`tests/spectrum-build.test.js` with a temporary bank file (the build takes a folder of banks as an
argument, so the test does not touch `z80/banks/`); `tape.fuse.js` for loading it for real.

## Documentation
`docs/spectrum.md` (the loader, the bank files, `banks.asm`), `docs/memory.md` (the map's banks),
`progress.md`.

## Open questions
- Is it worth a separate `.tap` for the banks, so a player who does not need them can load faster?
  (Only if the loading time is a complaint.)
