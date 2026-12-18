# Paged banks: copying data in from banks 0, 4 and 6

Status: draft (step 2 of `banked-data.md`; written ahead, build it only when a feature does not fit
the high block)
Depends on: spectrum/banked-data (step 1, done), spectrum/bank-loader (puts the data in the banks)
Estimated size: 250 lines

## Intent
A routine that makes the contents of a bank readable for a moment, copies what is wanted into
ordinary memory, and puts everything back, so data far larger than the two or three blocks we load
today (up to 48K more: banks 0, 4 and 6, uncontended, 16K each) can be used by routines that never
know a bank was paged. Nothing needs it yet (`banked-data.md`, "Who would use it"); this file
settles the rules so that the first feature that does need it is a small change.

## Scope
- In: `bank_copy` in a new Z80-only module `z80/platform/bank.asm` (like `draw.asm`, there is
  nothing to port: JavaScript has no banks); its rules and clobbers; the harness changes so that a
  Fuse test can use it; tests and docs.
- Out: loading the banks (`bank-loader.md`); any feature's data; running code from a bank (never:
  see "Rules").

## The routine
`bank_copy`: `A` = bank (0, 4 or 6), `HL` = source address in the window (`0xC000-0xFFFF`), `DE` =
destination (below `0xC000`, and not in screen A's bitmap while it is being shown), `BC` = bytes.
It returns with `A`, `BC`, `DE` and `HL` as `ldir` leaves them.

```
bank_copy:
        ; 1. new = (screen_port & 0xF8) | bank   ; keeps the screen choice and the 48K ROM
        ; 2. out (c), new                        ; bank in at 0xC000: screen B and the high block are gone
        ; 3. ldir
        ; 4. out (c), (screen_port)              ; bank 7 back, as the game left it
        ret
```
- The port value is built from `screen_port` (`screen.asm`, the last value written), not from a
  constant, so the screen being shown does not change. Bit 4 (the ROM) stays 1 and bit 5 (the lock)
  stays 0, as in the game.
- It takes about 21 T-states a byte, plus about 100 for the two port writes. A whole bank is about
  340,000 T-states, **over two updates**: nothing is copied during play (see "Rules").

## Rules (each is a test or a review point)
1. **Never during an update that draws.** While a bank is in, screen B and the high block are
   not there: any draw, erase or read of either would hit the wrong memory. So `bank_copy` is called
   only where nothing is drawn: between states (title, map, mothership, the building and ships
   pages, game over) and never from `game_update`'s play path.
2. **The interrupt may run.** `screen_isr` only counts ticks in bank 2 and does not write the
   port (checked: it is `push af`, a counter, `pop af`, `ei`, `reti`; the port is written only in
   `screen_swap` and `screen_init`), so interrupts need not be turned off. The test below runs the
   routine across a frame interrupt to prove it. (If the interrupt ever starts to touch the port or
   bank 7, `di` goes in and this file changes.)
3. **The stack is below the window.** `STACK_TOP` is `0xC000`, growing down: a push while a bank is
   in is safe. Never point `SP` into the window.
4. **No code runs from a bank,** and none is called while one is in. Data only, copied out.
5. **The destination is never in the window.** Checked by an `ASSERT` on the caller's constant where
   it is a constant, and in a test where it is not.
6. **A ship or a page reads its copy,** not the bank: the copy lives in the same fast or slow
   memory as any other table, and is the only thing the rest of the game knows.

## Target hardware
No play cost (rule 1). The routine is about 30 bytes, in the **slow block**, since nothing in play calls
it. Its callers are slow sections too, so a plain `call` reaches it.

## Acceptance criteria
- [ ] A test fills bank 0, 4 and 6 with different patterns, copies from each into bank 2 and
  compares: every byte arrives, and nothing above the length is written.
- [ ] After the call bank 7 is paged in, and screen B and the high block are as before (a pattern
  written there first is unchanged).
- [ ] `screen_port` and the port's last value are the same before and after, in each of the two
  screen choices.
- [ ] The routine runs correctly across a frame interrupt (the copy is long enough to include one).
- [ ] The tape's high block still loads and a whole game replay still matches (nothing else moves).

## Tests
`tests/spectrum/bank.fuse.js`: the above. The harness (`tools/fuse/dump.js`) keeps its results in bank
7 and reads them after each case, so a case must leave bank 7 in: the test for the routine
checks that, as the acceptance list says. Pattern data is written into a bank by the test's own code
(page in, `ldir`, page out), so no tape is needed.

## Documentation
`docs/memory.md` (section 7 and the map: the banks, "page in for the moment you copy"),
`docs/spectrum.md` (the routine and its rules), `CLAUDE.md` (the open question closes), `progress.md`.

## Open questions
- Whether the first feature wants a streaming copy (a screen's worth in pieces over several
  updates) rather than one call; that is the feature's intent, with this routine as its step.
- `ex af,af'` and the shadow registers: free to use in the routine if a caller needs `BC` and
  `DE` back unchanged. Decide when the first caller is written.
