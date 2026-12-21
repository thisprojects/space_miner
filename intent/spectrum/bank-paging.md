# Banked code, part 2: calling into a bank

Status: done for code calls (part 2 of 3; built 2026-12-21; `bank_copy` for data, kept below, is not built).
Depends on: spectrum/bank-loader (part 1: a bank has code, loaded at `0xC000`, with an entry table)
Estimated size: 300 lines
Next: `bank-code.md`

## Intent
A routine in bank 2 that makes one of banks 0, 4 and 6 appear at `0xC000`, calls a routine in it, and puts bank 7 back,
so that game logic written for a bank is called like any other: with its parameters in registers, and its results back
in registers. Code in a bank runs **uncontended**, at the speed of bank 2, and each bank holds 16K.

## Why code can run in a bank at all
Bank 7 sits at `0xC000` all the time because it is screen B. While another bank is there, **screen B and the high block
are hidden.** That costs nothing if the logic that runs in the bank does not draw, and the update already has two
parts: logic first (`game_update`, `events_update`, `effects_update`), then drawing (`draw_screen`), then the swap.
Logic only writes records and reads tables, all in bank 2. So the rule is clean, and it is the one rule everything
below hangs on: **code in a bank never draws, and never reads or writes `0xC000` and above** except through its own
bank.

## The routine
`bank_call`, in bank 2, in `z80/platform/bank.asm` (Z80 only: JavaScript has no banks, like `draw.asm`). The call site
is a macro, `CALL_BANK bank, name`, so that the name in the source says what is called:

```z80
        CALL_BANK 0, enemyrocket_update_all     ; = call bank_call / DEFB 0 / DEFW enemyrocket_update_all_AT
```
- 6 bytes a call site (3 more than a `call`). The data follows the call, as with `rst`-style calls.
- `NAME_AT` is the entry's fixed address from `z80/banks.asm` (`bank-loader.md`), not the routine's own, so main
  never needs the bank's symbols.
- It pages the bank in, calls the entry, pages bank 7 back, and returns to the byte after the data.

**Contract (each is a test):**
1. **Every register the callee is given reaches it unchanged, and every register it returns comes back unchanged**, including `A`, the
   flags, `IX` and `IY`. The trampoline may use the stack and `AF'`; the game uses no shadow registers anywhere and
   the interrupt routine uses none (`screen_isr` is `push af`, a counter, `pop af`, `ei`, `reti`), so `AF'` is the
   trampoline's alone: nothing else, in bank 2 or in a bank, may use it (`ex af,af'` and `exx` are banned in the game by a
   conformance check, below).
2. **The port value is built from `screen_port`** (`screen.asm`, the last value written), not a constant:
   `(screen_port & 0xF8) | bank`, so the screen being shown, the 48K ROM bit (1) and the lock (0) are as the game
   has them. It is written back to `screen_port`'s own value on the way out (the game's byte is never changed, so
   `screen_swap` and the interrupt see no difference).
3. **A bank is never in during drawing**, so `draw_screen`, `screen_erase`, `screen_swap` and the panel are never called
   from a bank, nor is anything that touches screen B or the high block. Check by review and by the mapping test below.
4. **The interrupt may run** while a bank is in: `screen_isr` lives in bank 2 and does not write the port (checked), so
   interrupts stay on, and the test runs a bank routine across a frame interrupt to prove it. (If the interrupt ever
   touches the port or bank 7, `di`/`ei` go in and this file changes.)
5. **The stack is below the window** (`STACK_TOP` is `0xC000`, growing down): a push while a bank is in is safe. A bank routine
   never points `SP` into the window.
6. **No bank calls another bank**, and a bank routine calls bank 2's routines as ordinary `call`s to the addresses in
   `main-symbols.asm`. (Two banks at once cannot be at `0xC000`.) A bank calling the **same** bank's other routines is
   an ordinary `call`.
7. **Nothing in a bank is called from the slow or high blocks' code at play time** (it would be a `CALL_BANK` from
   contended memory: allowed, but nothing needs it).

**Cost:** an `out` each way, the stack pushes and the jump: aim for **no more than 150 T-states and 45 bytes** for
`bank_call`, measured (the test records it). A routine that is called every update through it pays that every update, so a
caller that nearly always has nothing to do checks first, in bank 2 (as `game_play` does for the enemy rockets, a
two-byte look at the pool).

The routine sketched, to be settled in the build (the constraints above fix everything but this):
```
bank_call:                      ; the inline data is [bank][entry low][entry high]
        ex (sp), hl             ; HL = the data; the stack now holds the caller's HL
        push af                 ; and AF
        ; A = (screen_port & 0xF8) | bank ; out (0xFD), a  (the port, A in the high address byte)
        ; the entry address becomes a return address, so that `ret` jumps to it
        ; bank 7 back on return, flags and A kept, to the byte after the data
```
`out (0xFD), a` writes port `0x7FFD` with the value in `A`, because the 128K decodes only `A15 = 0` and `A1 = 0` for the
paging port (`A` is on the high address lines), so `BC` does not have to be saved. **Check that in Fuse first** (open question);
if it does not hold, `BC` is pushed too.

## As built (2026-12-21)
`z80/platform/bank.asm` holds one macro, `BANK_ENTRY name, number, entry`, which makes a **stub per routine** in bank 2 under
the routine's own name, instead of one shared `bank_call` with a `CALL_BANK` at each call site. Callers keep a plain
`call name`. A stub is 22 bytes: `push af / ld a,(screen_port) / and 0xF8 / or number / out (0xFD),a / pop af / call entry /
push af / ld a,(screen_port) / out (0xFD),a / pop af / ret`. It costs about **138 T-states** over a plain call (measured, 4,096
calls), inside the 150 budget. Why stubs: no data bytes at each call site and no pointer to read; the price is 22 bytes a routine
in bank 2 where the trampoline would have been about 40 once and 6 a call site, so it is cheaper while few routines are in banks
(the enemy rockets need 3 or 4 entries). Switch to a shared trampoline if more than about 8 entries are needed.
- **Registers:** every register reaches the routine as given and every one it sets comes back, flags included; only AF is
  used, on the stack. `out (0xFD), a` writes port 0x7FFD without BC (the high address lines are A's).
- **Interrupts:** not disabled. The frame interrupt only uses AF and the stack (below 0xC000), and never touches 0xC000 and above,
  so it is safe with any bank in; the test runs a routine in a bank across a real frame interrupt.
- **The port value** is `screen_port` with the low 3 bits changed, so the screen shown, the ROM and the lock are kept.
- **Name clash for part 3:** the stub is `name:` in bank 2, so `main-symbols.asm` has `name`, and a bank that defines `name` as its
  routine would define it twice. Part 3 must name the routine in the bank differently (for example the stub `enemyrocket_update_all`
  and the routine `bank_enemyrocket_update_all`), or have the build leave stubs out of `main-symbols.asm`.
- **Pasmo notes:** `bank` is a reserved word (not usable as a macro parameter); a macro must be defined before its first use, and
  the Fuse harness puts includes after the test code, so the tests `INCLUDE "platform/bank.asm"` at the top of each case.
- **Tests** (`tests/spectrum/bank.fuse.js`, 4): registers and flags both ways; 0xC000 shows the bank during the call and screen B, the
  high block and `screen_port` are back after (both screens); a routine in a bank runs across a frame interrupt and interrupts are
  still on; the T-states. Removing the page-back `out` makes all four fail.

## Data (the earlier design, kept)
`bank_copy`: `A` = bank, `HL` = source in the window, `DE` = destination below `0xC000`, `BC` = bytes; it pages the bank in,
`ldir`s, and puts bank 7 back. About 30 bytes in the slow block, called only between states (never in an update that
draws: screen B and the high block are hidden for the length of the copy, about 21 T-states a byte). It is for a
feature whose *data* (screens, tunes) outgrows the high block. **Nothing needs it**; it is written down so it is a small
change if something does, and it follows the same contract (port from `screen_port`, interrupts may run, bank 7 back).

## Target hardware
Contended memory is not involved: banks 0, 4 and 6 are even, so uncontended; bank 7's contention matters only to code in
the high block. The trampoline and its call sites are in bank 2 (hot). The Fuse routine tests do not use `bank_call` (they include
a module directly in bank 2), so the trampoline has its own test, and the real layout is seen by the tape test.

## Acceptance criteria
- [ ] A test bank (a few routines that fill registers with patterns, return values in `A`, `HL`, `IX` and the flags, and
  read bank 0's own bytes) is called through `bank_call`: every register the callee was given arrives, and every
  one it returns is back, for `AF`, `BC`, `DE`, `HL`, `IX` and `IY`.
- [ ] After the call bank 7 is paged in; screen B and the high block are as before (a pattern written there first is
  unchanged); `screen_port` is the same; and the screen choice is kept in each of the two screens being shown.
- [ ] A bank routine that runs across a frame interrupt is not disturbed (the interrupt count advanced, the result right).
- [ ] While the bank is in, `0xC000` reads the bank's bytes, not screen B's (so the mapping really changed).
- [ ] The cost of the call is measured and recorded, no more than 150 T-states.
- [ ] The tape test's real tape still starts, and a whole game replay (calling nothing in a bank yet) still matches.

## Tests
`tests/spectrum/bank.fuse.js`, following the logging approach: the harness (`tools/fuse/dump.js`) keeps its results in bank 7 and
reads them after each case, so each case must leave bank 7 in (the acceptance list says so). Pattern code and data are written into a bank by the
test's own code (page in, `ldir`, page out), so no tape is needed for this part; a bank written this way is at the same
`0xC000`. The timing of the call uses the frame-counter pattern of `render.fuse.js`.

## Documentation
`docs/memory.md` (section 7 and the map: banks, "code in a bank", the rule that it never draws), `docs/spectrum.md` (the routine,
the macro and the contract), `CLAUDE.md` (the layout notes: code in a bank, the open question closes), `progress.md`.

## Open questions
- Does `out (0xFD), a` reach port `0x7FFD` in Fuse and in the 128K's decoding? (Then `BC` is not needed.)
- Whether the first caller wants a second entry mode that does not restore bank 7 (two calls in a row into one bank): only
  if the trampoline's cost shows up in the budget; it adds a rule (bank 7 must be back before any draw).
- The conformance test (`tests/fuse-conformance.test.js` style, but over `z80/`) gets a check that nothing but `bank.asm` uses
  `ex af,af'` or `exx`, so the rule does not rot.
