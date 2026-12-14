# Erasing with bounding boxes

Status: draft
Depends on: framebuffer, lines
Estimated size: 250 lines

## Intent
Remove the previous graphics without clearing the whole playfield.

## Scope
- In: recording a box for each object drawn, a fixed list per buffer, clearing those boxes
  before drawing into that buffer again, boxes that wrap.
- Out: merging overlapping boxes.

## Target hardware
Each buffer is reused every second update, so it keeps its own list. Boxes are widened to
whole bytes. A 32 pixel asteroid is about 165 bytes, so eight are about 1,300 bytes,
against 5,120 for the whole playfield (estimates). A list of 48 boxes covers the current
pools and the 16 dots of the blast radius.

All boxes are cleared before anything is drawn, so overlapping objects stay intact.

## Acceptance criteria
- [ ] No trails are left in either buffer.
- [ ] Wrapped objects are fully erased.
- [ ] The list cannot overflow with all pools full.

## Tests
Draw, move and erase over several buffer swaps; wrapping; a full list.

## Documentation
Draw and erase order, in `docs/display.md`.
