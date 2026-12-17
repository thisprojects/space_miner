# Optimisation: making room in fast memory

Status: done
Depends on: slow-ram
Estimated size: 500 lines

## Intent
Free bank 2 for the features still to come, without slowing play. 608 of 15,104 bytes were free.
`slow-ram` adds the second block and moves the title tune (237 bytes). This moves the rest.

Sizes below are read from the build's symbol file (14,496 bytes in all), rounded.

## Stage 1: move what does not run in play, to `0x6000`
| What | Bytes | Runs |
|---|---|---|
| Music player, its record and the title loop | 490 | title |
| `mothership.asm` and `menu.asm` | 415 | delivery and the menu |
| Drawing the title, game over and mothership screens, with their words | 215 | those screens |
| `screen_init`, `panel_reset` with its labels and colours | 300 | once, and after a full screen |
| **Total** | **about 1,420** | |

`level.asm` and `game.asm` hold about 300 more bytes of rare routines, among ones used in play.
Splitting a module in two is worth it only if the room is needed.

## Stage 2: use the top of bank 2, at no cost in speed
The program holds about 1,400 bytes of empty buffers, which need no place in the tape: the
playfield row table (320), and the box, dot and colour erase lists for both screens (1,096).

`0xBB00-0xBBBA` (187 bytes) and `0xBBBE-0xBCFF` (322) are fast memory that nothing uses, around
the interrupt jump. Moving buffers there frees **about 500 bytes**: the row table fits the second
gap. The stack is left alone.

## Only if still short, each measured first
| What | Could save | Cost |
|---|---|---|
| The font (472 bytes) to slow memory | 470 | text draws a little slower; the panel writes digits in play |
| Smaller erase lists, if play never fills them | up to 500 | none, once the most ever used is known |
| Records or lists below the stack, once its depth is measured | up to 400 | none |
| Keep 8 angles of the asteroid shapes (768 bytes) and ship (320), and turn them by swapping and negating | 800 | work in the drawing loop, where time is shortest |

## Scope
- In: stages 1 and 2, and the measurements for the last table.
- Out: the extra 128K banks, and any change to how the game plays or looks.

## Target hardware
Code at `0x6000` is contended, so only code with time to spare goes there. The title loop ticks the
music twice an update and has little else to do. Moved modules keep their names; a new file is
made only where part of a module moves, in both trees.

Stage 1 and stage 2 should leave **about 2,700 bytes** free.

## Acceptance criteria
- [x] At least 2,500 bytes of bank 2 are free (it reached that; the zone map
      icons and their colour cells have since taken it to 2,382).
- [x] The timing tests give the same frame counts and whole-game figures as before.
- [x] Title, play, mothership and game over behave as before on a Spectrum 128 in Fuse.
- [x] The build reports the room left in each region, and stops if one overflows.

## Tests
The existing Fuse tests and timings; a build test for the address of each moved routine and
buffer.

## Documentation
The memory map in `docs/memory.md` and `docs/spectrum.md`.

## Results
Stages 1 and 2 are built. Bank 2 went from 14,496 to 11,813 bytes (**3,291 free**), and the slow
block holds 2,221 of 8,192. That is more than estimated, as the rare routines of `level.asm` and
`game.asm` moved too: sections can sit inside a module, so none was split.

The measurements for the last table have not been made: nothing needs that room yet.

The first build broke docking: the countdown ran straight on into `game_dock`, which had moved.
The other Fuse tests keep everything in fast memory, so none saw it. It now jumps there,
`tests/slow-sections.test.js` checks every section's edges, and the tape test plays the end of
the countdown, a launch and game over from the real tape.
