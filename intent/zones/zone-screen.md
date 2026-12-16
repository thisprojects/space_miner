# Zone screen

Status: draft
Depends on: buildings, display (lines, text)
Estimated size: 350 lines

## Intent
A picture of the chosen zone that shows how built up it is.

## Scope
- In: a static picture for each of the 6 zones, drawn from line endpoints with the line
  routine, one stage drawing for each building level, and colour cells for what is built.
- Out: choosing a zone (`choose-zone.md`) and the building menu (`buildings.md`).

## Behaviour
- The picture is drawn once, when the screen opens, into both buffers, as the mothership
  words are. Nothing is redrawn each update except the menu arrow.
- A building is a few lines (about 20 to 40 bytes of endpoints). Each level adds lines
  to the one before.
- Colour is by 8x8 cell, so a building that is built is tinted, and one not yet built is
  white or dim.

## Target hardware
Data about 1,000 to 2,000 bytes for six zones, in contended RAM. Drawing takes a few updates
at most; nothing is per frame.

## Acceptance criteria
- [ ] Each zone is recognisably different, and each level of each building shows.
- [ ] The picture draws into both buffers and survives the swap.
- [ ] Nothing is drawn outside the playfield and panel areas.

## Tests
Draw every zone at every level and compare the screen bytes between JavaScript and Z80.

## Documentation
The data format and the drawing routines, in `docs/display.md` and `docs/spectrum.md`.
