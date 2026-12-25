# Banked code, part 1: loading and building the other banks

Status: done (part 1 of 3; rewritten 2026-12-20 for code, where `banked-data.md` had data only; built 2026-12-21)
Depends on: spectrum/banked-data (step 1, done: the loader and the third block), spectrum/build (done)
Estimated size: 300 lines
Next: `bank-paging.md` (calling into a bank), then `bank-code.md` (moving the enemy rockets in, as the proof)

## Intent
Bank 2 has 208 bytes free, and play code cannot live anywhere else yet: the slow and high blocks are
contended, and the data-only paging written earlier would only copy tables into the same full block. Banks 0, 4
and 6 are **not** contended and hold 16,384 bytes each, so code that runs once an update (enemy logic, turrets)
can run at full speed from them, if the tape puts it there and the build can assemble it. This part does that and
nothing else: no code is moved and nothing calls into a bank yet.

## Scope
- In: `tools/build-spectrum.js` builds one more block for each bank that has a file; the BASIC loader pages each in
  before its `LOAD`; the two-way exchange of symbols between the main program and a bank; limits and the report
  line; tests and docs.
- Out: calling into a bank (`bank-paging.md`); moving any module (`bank-code.md`); a different tape format (turbo
  loaders, a separate `.tap` for the banks: not now).

## The loader
Step 1's line is `CLEAR 24575: LOAD ""CODE: LOAD ""CODE: POKE 23388,23: OUT 32765,23: LOAD ""CODE: RANDOMIZE USR n`.
With banks it is, for each bank `b` that has a block, in order 0, 4, 6: `POKE 23388,16+b: OUT 32765,16+b: LOAD ""CODE`,
**then the high block's** `23` pair and `LOAD`, so bank 7 is paged in last and is what the game finds. The `16` is
the 48K ROM bit, as the `23` is. **The POKE is required** (`BANKM`, found in step 1): without it the 128K ROM pages
the old bank back.
- Each block loads at `0xC000`, at most 16,384 bytes; the build refuses more and names the bank.
- The BASIC line grows by about 30 bytes a bank. It stays one line; the header's length is computed as now.
- Tape time grows with the data: 16K is about 100 seconds at 1,500 baud. Compression is not planned (it would need
  a decompressor in play-time memory); the report says so, so it is a choice and not a surprise.

## Building a bank
A bank is its own assembly, because every bank is at `0xC000` (pasmo cannot put two blocks at one address in one pass).
- `z80/banks/bank0.asm`, `bank4.asm`, `bank6.asm` (any may be missing). Each starts `ORG 0xC000`, then
  `INCLUDE "main-symbols.asm"` (the build adds the folder it wrote it in to the include path), then **its entry table** (below), then `INCLUDE`s the modules that live
  there (`INCLUDE "game/enemyrocket.asm"`). A module keeps its name and its routine names: it is the same file
  as in the JavaScript tree's pairing, and only `bankN.asm` says where it is assembled. **A banked module is not
  included by `main.asm`**; the Fuse routine tests keep including it directly, in bank 2, as they do now.
- **Order of assembly:** main first, then each bank. The main program needs only the *addresses of the entries*,
  which are constants (below), so it does not need the bank assembled; the bank needs main's symbols (records,
  tables, `collision_near`, constants), which the build takes from main's symbol file.
- `build/main-symbols.asm` is main's symbol file as plain `NAME EQU value` lines (pasmo's `.sym` already is that
  form; any local labels that do not assemble as a name are dropped). A bank includes **only this** from main (not
  `constants.asm` or `structs.asm`, which it already carries), so no name is defined twice.
- **The entry table.** The first bytes of a bank are `jp routine` for each routine main calls, 3 bytes each, in
  the order of `z80/banks.asm`, a hand-written file `main.asm` includes:

```z80
; z80/banks.asm
ENEMYROCKET_UPDATE_ALL_AT   EQU 0xC000      ; bank 0, entry 0
ENEMYROCKET_LAUNCH_AT       EQU 0xC003      ; entry 1
```
  and `bank0.asm` begins `jp enemyrocket_update_all`, `jp enemyrocket_launch`. The build checks after assembling the
  bank (from its symbol file) that each `NAME_AT` is where the jump to that routine is, and fails naming the entry
  if not. So main never needs a bank's addresses beyond these fixed ones, and entries are added at the end only.
- Data a bank holds that main reads is out of scope here (see `bank-paging.md`, "Data").
- **Generated tables** that belong in a bank say so in `tools/tables.js` (`bank: 0`, beside `slow: true`); nothing
  is moved by this part.

## Target hardware
No play cost: nothing runs from a bank yet. The report prints, for each bank, the bytes used and left; the fast,
slow and high blocks' lines are as now. With no bank files, the tape and the report are exactly as today.

## Acceptance criteria
- [x] With no bank files, the tape and the build report are as they are now (three blocks).
- [x] With a test bank file the tape has a block for it, its header's address is `0xC000`, the loader line has the
  matching `POKE` and `OUT`, and bank 7's are last.
- [x] A bank over 16,384 bytes fails the build, naming the bank.
- [x] An entry whose `NAME_AT` is not at its jump fails the build, naming it.
- [x] A bank that names a symbol main does not have fails the build with the assembler's message and the bank's name.
- [x] The real tape in Fuse loads a test bank, and a patch (code run once the game has started) pages bank 0 in, reads
  the bytes it expects at `0xC000`, pages bank 7 back, and the game goes on (a title is shown).
- [x] The build prints the size of each bank.

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing).

## Tests
- `tests/spectrum-build.test.js` with a temporary folder of banks (the build takes the folder as an argument, so a
  test never touches `z80/banks/`): the block count, headers, the loader line, the limits, the entry check, the
  symbol file (no name twice).
- `tape.fuse.js`: loading it for real, as above. This is the only place a real bank is seen; the routine tests never
  see one. It follows the logging approach (`intent/foundation/testing.md`).

## Documentation
`docs/spectrum.md` (the loader, the bank files, `banks.asm`, `main-symbols.asm`), `docs/memory.md` (the map's banks),
`CLAUDE.md` (the bank files in the layout and the open question), `progress.md`.

## As built
`tools/build-spectrum.js`: `build(outDir, { banks, entries })` (the folder of bank files and the entries file; defaults
`z80/banks/` and `z80/banks.asm`), `tape(slow, fast, high, entry, banks)`, the constants `BANK_START`, `BANK_LIMIT`,
`BANK_NUMBERS`. `z80/banks.asm` (comments only for now) is included by `main.asm`. The entries file lines are
`NAME_AT EQU 0xC000 ; bank 0`, and the build checks the bytes at that address are `jp` to the label `name` (lower case).
- **The numbered local labels:** pasmo's symbol file lists `PROC` locals as numbers (`00000002 EQU ...`); the build keeps only
  names that start with a letter or underscore. That settles the open question about the symbol file.
- **pasmo and the size limit:** a block that passes `0xFFFF` only gives a warning and an *empty* `.bin`, so the build fails on the
  warning (`bank N is more than 16,384 bytes and does not fit`); an exactly full bank (16,384) is accepted.
- **Errors name the bank:** `bank 0 did not assemble: <pasmo's message>`, `TEST_TWO_AT (bank 0, 0xc006) is not a jump to test_two`,
  an entry for a bank with no file, or for a bank number that cannot hold code (anything but 0, 4, 6).
- **Tests:** 9 in `tests/spectrum-build.test.js` (no banks as before, the block and loader line, the order 0 4 6, the size limit
  and an exact fit, entries, a missing name, the symbol file), and `tape.fuse.js` ("the tape loads a block into each of banks 0, 4
  and 6, and bank 7 is back": a patch pages each in, compares six bytes at `0xC000`, puts bank 7 back, and the zone map, drawn
  into screen B, shows only if all matched; mutating an expected byte makes it fail). The patch is tiny because it runs from the
  slow block, which had 228 bytes free.
- **For part 3:** the tape test can run code once after start-up (a patch), then watch the screen. It cannot run *N updates* and read
  records. `bank-code.md` needs that (a patch that runs the updates and shows a checksum of the records on screen is the likely way).

## Open questions
- Is it worth a separate `.tap` for the banks, so a player who does not need them can load faster? (Only if loading
  time is a complaint; the game needs them once turrets are in.)
