# Ore countdown screen: port

Status: done
Depends on: game-flow/ore-countdown, spectrum/slow-ram
Estimated size: 450 lines

## Intent
The ore countdown screen on the Spectrum, matching the prototype, with its code and words in slow
memory.

## Scope
- In: `z80/game/tally.asm`, `z80/platform/tally.asm`, the `TALLY` state, the coin beep.
- Out: moving other screens to slow memory.

## Target hardware
The tally routines, the screen's drawing and its words go in the slow block at `0x6000`. They
call the text and screen routines in bank 2. Contention slows them, but the screen has almost
nothing else to do.

Bank 2 gets only what reaches the screen from the game: the state change, the calls, the effect's
8-byte row and its check. That was estimated at about 120 bytes.

The screen is cleared and drawn in both buffers on the way in, and the panel reset on the way out.
Each may take more than one update, as other screen changes do.

## Acceptance criteria
- [x] The screen behaves as in the prototype, on a Spectrum 128 in Fuse.
- [x] The tally record matches JavaScript after every update.
- [x] The routines, words and drawing are at `0x6000` or above and below `0x8000`.

## Tests
Fuse: the record against JavaScript for no ore, several types, the bonus and a skip; the screen
against the JavaScript picture.

## Documentation
The routines, and where they are, in `docs/spectrum.md`; sizes in `docs/memory.md`.

## As built
Bank 2 grew by 119 bytes, counting the shared tables, and the slow block by 489. The screen's
numbers are all redrawn every update, as in the browser, not only those that change. Its cost
per update has not been timed.
