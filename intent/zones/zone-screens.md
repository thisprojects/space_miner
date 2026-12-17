# Zone title screens

Status: draft
Depends on: choose-zone, progression (overview)
Estimated size: 350 lines, in the browser; the Spectrum port is its own intent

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

## Target hardware
A picture is about 150 bytes of line data, drawn once into each buffer, like the map. The words
are about 150 bytes each. All in the slow block: about 1.8 KB for six, against 3.3 KB free. It
covers the status panel, as the map does.

## Acceptance criteria
- [ ] Each zone shows its own picture and text.
- [ ] Space starts the zone and nothing else does.
- [ ] A completed zone says so.
- [ ] The picture fits the playfield and costs no more than one screen redraw.

## Tests
Each picture draws within the screen; the text fits; a screen for every zone; the Z80 matches
the JavaScript screen.

## Documentation
The screen, in `docs/game-flow.md`.

## Decided
- This replaces the earlier decision that the map was the only picture of the zones.
