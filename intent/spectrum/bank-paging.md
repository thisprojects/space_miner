# Banked code, part 2: calling into a bank

Status: done for code calls (part 2 of 3; built 2026-12-21; `bank_copy` for data, kept below, is not built).
Depends on: spectrum/bank-loader (part 1: a bank has code, loaded at `0xC000`, with an entry table)
Estimated size: 300 lines
Next: `bank-code.md`

## Intent
Code in bank 2 that makes one of banks 0, 4 and 6 appear at `0xC000`, calls a routine in it, and puts bank 7 back,
so that game logic written for a bank is called like any other: with its parameters in registers, and its results back
in registers. Code in a bank runs **uncontended**, at the speed of bank 2, and each bank holds 16K.

## Why code can run in a bank at all
Bank 7 sits at `0xC000` all the time because it is screen B. While another bank is there, **screen B and the high block
are hidden.** That costs nothing if the logic that runs in the bank does not draw, and the update already has two
parts: logic first (`game_update`, `events_update`, `effects_update`), then drawing (`draw_screen`), then the swap.
Logic only writes records and reads tables, all in bank 2. So the rule is clean, and it is the one rule everything
below hangs on: **code in a bank never draws, and never reads or writes `0xC000` and above** except through its own
bank.

## The stub
`z80/platform/bank.asm` (Z80 only: JavaScript has no banks, like `draw.asm`) holds one macro, `BANK_ENTRY name, number, entry`,
which makes a **stub per routine** in bank 2 under the routine's own name. Callers keep a plain `call name`. `entry` is the
routine's fixed address from `z80/banks.asm` (`bank-loader.md`), so main never needs the bank's symbols.

A stub is 22 bytes: `push af / ld a,(screen_port) / and 0xF8 / or number / out (0xFD),a / pop af / call entry / push af /
ld a,(screen_port) / out (0xFD),a / pop af / ret`.

**Contract:**
1. **Every register the routine is given reaches it unchanged, and every one it returns comes back unchanged**, flags, `IX` and
   `IY` included. The stub keeps only AF, on the stack; `out (0xFD), a` writes port `0x7FFD` without using `BC`.
2. **The port value is built from `screen_port`**, `(screen_port & 0xF8) | number`, so the screen shown, the ROM and the lock are
   as the game has them. `screen_port` is never changed.
3. **A bank is never in during drawing**, so nothing in a bank calls anything that draws or touches screen B or the high block.
4. **Interrupts stay on.** `screen_isr` lives in bank 2, uses only AF and the stack, and does not write the port. If it ever
   touches the port or `0xC000` and above, the stubs need `di`/`ei`.
5. **The stack is below the window** (from `0xC000`, growing down). A routine in a bank never points `SP` into the window.
6. **No bank calls another bank.** A routine in a bank calls bank 2's routines, and its own bank's, as ordinary `call`s.

**Cost:** about **138 T-states** over a plain call (measured, 4,096 calls; the target was 150). A caller that nearly always has
nothing to do checks first, in bank 2.

## As built (2026-12-21)
- **Changed from the draft:** it planned one shared `bank_call` with a 6-byte `CALL_BANK bank, name` at each call site. Stubs need
  no data bytes after the call and no pointer reading; the price is 22 bytes a routine where the trampoline would have been about
  40 once, so it is cheaper while few routines are in banks. Switch to a shared trampoline if more than about 8 entries are needed.
- **Name clash, for part 3:** the stub is `name:` in bank 2, so `main-symbols.asm` has `name`, and a bank that defines `name`
  would define it twice (`bank-code.md` says how this is settled).
- **Pasmo notes:** `bank` is a reserved word (not usable as a macro parameter); a macro must be defined before its first use, and
  the Fuse harness puts includes after the test code, so the tests `INCLUDE "platform/bank.asm"` at the top of each case.

## Data (the earlier design, kept)
`bank_copy`: `A` = bank, `HL` = source in the window, `DE` = destination below `0xC000`, `BC` = bytes; it pages the bank in,
`ldir`s, and puts bank 7 back. About 30 bytes in the slow block, called only between states (never in an update that
draws: screen B and the high block are hidden for the length of the copy, about 21 T-states a byte). It is for a
feature whose *data* (screens, tunes) outgrows the high block. **Nothing needs it**; it is written down so it is a small
change if something does, and it follows the same contract (port from `screen_port`, interrupts may run, bank 7 back).

## Target hardware
Contended memory is not involved: banks 0, 4 and 6 are uncontended. The stubs are in bank 2 (hot). The Fuse routine tests do
not use them (they include a module directly in bank 2), so the stub has its own test, and the real layout is seen by the tape test.

## Acceptance criteria
- [x] Registers and flags reach a routine in a bank and come back (`AF`, `BC`, `DE`, `HL`, `IX`, `IY`).
- [x] While the bank is in, `0xC000` reads the bank's bytes; after, screen B, the high block and `screen_port` are as before, with
  either screen shown.
- [x] A routine in a bank runs across a frame interrupt, and interrupts are still on after.
- [x] The cost is measured, no more than 150 T-states.

## Tests
`tests/spectrum/bank.fuse.js` (4 tests), following the logging approach. The test program writes its own bank into bank 0 (page
in, `ldir`, page bank 7 back), so no tape is needed; results are read with bank 7 in. Removing the page-back `out` from the stub
makes all four fail.

## Documentation
`docs/memory.md` (section 7 and the map: banks, "code in a bank", the rule that it never draws), `docs/spectrum.md` (the routine,
the macro and the contract), `CLAUDE.md` (the layout notes: code in a bank, the open question closes), `progress.md`.

## Open questions
- The 128K's real decoding of `out (0xFD), a` (it works in Fuse; a real machine has not been tried).
