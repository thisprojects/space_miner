# Z80 line drawing

Status: draft
Depends on: screen, display (lines)
Estimated size: 350 lines

## Intent
The same lines as JavaScript, as fast as practical.

## Scope
- In: line drawing with wrapping, drawing a shape from a vertex table.
- Out: clipping, dotted lines.

## Target hardware
The hottest code in the game. Separate loops for shallow and steep lines, held in bank 2.

## Acceptance criteria
- [ ] Pixels are identical to JavaScript for every test case.
- [ ] T-states per pixel are recorded for each direction.

## Tests
All octants, single points, wrapping.

## Documentation
The algorithm and its cost, in `docs/spectrum.md`.
