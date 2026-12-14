# Z80 box erasing

Status: draft
Depends on: screen, display (erasing)
Estimated size: 250 lines

## Intent
Clear last time's bounding boxes quickly.

## Scope
- In: box lists for both screens, clearing, wrapping.
- Out: merging boxes.

## Target hardware
Unrolled clearing by box width. Cost is measured per box.

## Acceptance criteria
- [ ] The same bytes are cleared as in JavaScript.
- [ ] T-states per box size are recorded.

## Tests
Box widths, wrapping, a full list.

## Documentation
Costs, in `docs/spectrum.md`.
