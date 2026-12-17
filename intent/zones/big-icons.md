# Larger building icons on the zone map

Status: done
Depends on: choose-zone
Estimated size: 450 lines, both versions, tests and documentation.

## Intent
The three buildings on the zone map are hard to tell apart at 8x8. They become 16x16 icons: four
times the area, drawn with the same routine that draws text.

## Scope
- In: the map's icons, its layout, the colour cells they need, and the zone map on both versions.
- Out: the building screen, which keeps its 8x8 graphics; no change to how the map plays.

## Design
- Each icon is 4 character cells (top left, top right, bottom left, bottom right), 32 bytes, so
  drawing is four copies by the text routine and nothing is erased first.
- `tools/icons.js` holds the pictures of the built icons and writes the outlines from them (the
  pixels that touch a gap), for `js/platform/icons.js` and `z80/platform/icons.asm`.
- A built icon is coloured in all 4 cells. All 18 buildings built is 72 coloured cells, so the
  limit on coloured cells in a buffer rises from 48 to 80.
- The icons are 3 cells apart, so there is a cell of padding between them, and the frame stands 4
  pixels clear of them. A zone is 8 cells wide and 6 rows tall: its name (and the arrow), a
  blank row, the icons, a blank row and their levels. Zones start at columns 1, 12 and 23 and rows
  3 and 13, so the lines between them are 10 pixels long and 18 down.
- The zones are named ALPHA, BETA, GAMMA, DELTA, EPSILON and ZETA, shown on the map and in the
  building screen's title. The map covers the status panel, as the building screen does, and its
  keys are on row 22. The Spectrum keeps the names in 8-byte entries. A finished zone shows DONE
  centred under its icons.
- The pictures: a crane over a ship on the slip (shipyard), distillation towers with a flare
  stack and a storage tank (fuel refinery), and a works with a chimney (munitions).

## Target hardware
Icons: 192 bytes and about 65 bytes of code, in the slow block. The extra colour cells take about
120 bytes of fast memory: the lists grow by 64 bytes each, and the panel's two lists of 27 bytes
no longer fit the free space at `0xBB00` and move into the body. The map is drawn once into each
buffer when it opens or the frame moves, as before.

## Acceptance criteria
- [x] The map shows 16x16 icons, an outline until built and filled, in a colour, once built.
- [x] With everything built every icon is coloured: no cell is dropped.
- [x] The Spectrum map matches the browser's, bit for bit, with every building built.
- [x] The building screen is unchanged.

## Tests
The generated files match the generator; an outline lies within its icon; the map's icons,
colours, lines and frame; all 72 cells coloured; the Spectrum map against the browser's for
several games, and the buffers' layout.

## Documentation
`docs/game-flow.md`, `docs/display.md` (the limit), `docs/memory.md`, `docs/spectrum.md`,
`CLAUDE.md` (modules and tools), `progress.md`.
