# Spectrum: section overview

## Design
- ZX Spectrum 128, original and grey +2 timing, checked in an emulator.
- Assembled with pasmo into a `.tap`.
- Modules and routine names match the JavaScript tree.
- Z80 routines are tested automatically against JavaScript results.

## Stage 1: find the real budget
Do this as soon as the JavaScript framebuffer, line and erasing features are done.

1. `build.md`
2. `test-harness.md`
3. `screen.md`
4. `lines.md`
5. `erasing.md`
6. `timing.md`

## Stage 2: port the game
After the JavaScript prototype. The plan is in `intent/port/`.

## Later
- `slow-ram.md`: screens and data that are not needed in play, loaded below `0x8000`.
- `banked-data.md`: a third tape block in bank 7 above screen B (done, step 1: the ships' tables); paged banks 0, 4 and 6 (step 2, code in banks: `bank-loader.md` and `bank-paging.md`, done; `bank-code.md`, done: the enemy rockets are in bank 0).
- `optimisation.md`: moves the rest of what need not be in fast memory, and uses its empty top.
