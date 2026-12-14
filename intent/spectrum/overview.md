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
After the JavaScript prototype. Each port gets its own intent, written once the JavaScript
feature it copies is done.
