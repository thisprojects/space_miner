# Code and data in slow memory

Status: done
Depends on: build, test-harness
Estimated size: 200 lines

## Intent
Room for screens and data that are not needed in play. Bank 2 had 608 bytes free.

## Scope
- In: a second block in the tape at `0x6000-0x7FFF` (8,192 bytes, contended), a loader that loads
  both, a size limit for each, and the title tune moved there as the first thing in it.
- Out: the extra 128K banks, and `0xDB00` upwards (now `banked-data.md`).

## Target hardware
`0x5B00-0x5FFF` is left to the system variables and the BASIC loader. pasmo's `--tapbas` makes a
loader for one block only, so `tools/build-spectrum.js` writes the tape itself: a BASIC line
(`CLEAR 24575`, two `LOAD ""CODE`, `RANDOMIZE USR 32768`) and the two blocks.

Only code that is rare or has time to spare goes there: title, menus, and their words and data.
Nothing that draws or moves objects in play.

Moving the tune frees 237 bytes of bank 2. It is read only on the title.

## Acceptance criteria
- [x] The tape loads on a Spectrum 128 in Fuse and the game plays as before.
- [x] The title tune plays from slow memory.
- [x] The build reports both sizes, and stops if either block is too big.

## Tests
The tape's blocks, their addresses and checksums; the size limits. Loading it is checked in Fuse.

## Documentation
The memory map and loader, in `docs/spectrum.md` and `docs/memory.md`; the build notes in
`CLAUDE.md`.
