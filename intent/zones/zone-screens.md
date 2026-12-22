# Zone title screens

Status: done in the browser and on the Spectrum
Depends on: choose-zone, progression (overview), progression/zone-parameters
Estimated size: 350 lines in the browser; about 300 for the Spectrum's flow and drawing

## Intent
Choosing a zone shows a picture of it and says what the player has to do there.

## Scope
- In: one screen for each of the 6 zones, shown when the player enters it (from the map, at the
  start or from TRAVEL), with Space to go on.
- Out: animation, sound beyond what the map has.

## The screen
```
              ALPHA

        (a picture, in lines)

   OBJECTIVE
   BUILD ALL THREE BUILDINGS
   AT LEVEL 3 TO COMPLETE
   THIS ZONE.

   NEW HERE
   FIRST ZONE: LEARN THE ROCKETS.

              SPACE GO
```
- The picture is drawn with the line routine, 20 to 40 lines, in the zone's colour (the name's).
  It shows the zone's character: a quiet belt for ALPHA, scattered rocks for BETA, a dense field
  for GAMMA, a turret on a rock for ZETA, and so on.
- The text is three or four short lines: the objective (the same in every zone: build the
  three buildings to level 3) and the zone's new problem, with the ship that suits it.
- A zone already complete reads COMPLETE, and offers the zone to farm.
- Shown each time a zone is entered. (Decided: every time, so the screen is also a reminder of
  which ship to fly.)

## How it is built (decided)
- **No new state.** A ninth state would need 16-bit masks in `state.asm`. The screen is the map's: while `STATE_MAP` has
  `BUILD_PAGE` = 2 (`PAGE_ZONE`; 0 and 1 are the building screen's two pages) the map shows the zone's screen in place of
  itself, as the building screen shows the notice in place of its table. No new record byte, so no record addresses move.
- **Flow.** Space on an open zone sets `BUILD_ZONE` and `BUILD_PAGE` 2: the screen shows. The next Space clears the page and
  does what picking a zone did: back to the mothership (when travelling) or into the level. Nothing else does anything.
  Redrawing: the map's drawn-state key gains the page.
- **Pictures** are line lists in a generated table (`ZONE_PICTURES`: for each zone a count and up to 40 lines of x1, y1, x2, y2 in
  a 192 by 80 box, drawn at x 32, y 24), in white. They are not tinted in the zone's colour as first written: the Spectrum's
  limit of colour cells for each screen would not take a 24 by 10 box; the name is tinted.
- **Words.** The name (in its colour); OBJECTIVE and the same three lines in every zone; NEW HERE and two lines about what
  that zone really does today (its table row: speed, ore, pay, tough asteroids), not what turrets will do. A complete zone
  reads COMPLETE, and says to farm it. Since 2026-12-21 a line under NEW HERE says when the turrets come (level 3)
  and, in ZETA, EPSILON and DELTA, that armoured ones must be destroyed from level 1 (`contested-zones.md`). Texts are in the platform file, at most 28 characters a line.
- **Split.** Part 1: the screen and the flow in JavaScript, and the flow on the Spectrum (`game_map`), so that the recorded
  games still match; on the Spectrum the map stays on screen while the page is 2 until part 2. Part 2: the Spectrum's drawing
  (the pictures in the high block, the words in the slow block) and its tests.

## Target hardware
A picture is about 150 bytes of line data, drawn once into each buffer, like the map. The words
are about 150 bytes each. All in the slow block: about 1.8 KB for six, against 3.3 KB free. It
covers the status panel, as the map does.

## Acceptance criteria
- [x] Each zone shows its own picture and text.
- [x] Space starts the zone and nothing else does.
- [x] A completed zone says so.
- [x] The picture fits the playfield and costs no more than one screen redraw.

## Tests
Each picture draws within the screen; the text fits; a screen for every zone; the Z80 matches
the JavaScript screen.

## Documentation
The screen, in `docs/game-flow.md`.

## Decided
- This replaces the earlier decision that the map was the only picture of the zones.

## As built
- JavaScript: `js/platform/zonescreen.js`, `ZONE_PICTURES` in `tools/tables.js` (generated), `PAGE_ZONE`, `Game.pickZone` and
  `Game.enterZone`, and `tests/zone-screen.test.js` (4 tests). `zone-preview.html` is a throwaway page that draws the six.
- Spectrum: `z80/platform/zonescreen.asm`, the pictures in `z80/game/picture-tables.asm` (their own generated file, in the
  high block), `game_map` and the `build_key` page bit. Tests: `tests/spectrum/zonescreen.fuse.js`, a tape test, and a case
  in `states.fuse.js`; the recorded games gained a Space for the screen.
- Cost: the slow block grew by 579 bytes, mostly the words (7,361 used, 831 free), more than the 250 first thought; the
  high block by 966, the pictures (3,442 used, 6,030 free). Nothing in the fast block.
- The pictures are first drafts (rocks, trails, a ringed planet and a gate), the names' colours are the zones' own.
