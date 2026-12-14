# Hit tests

Status: draft
Depends on: movement
Estimated size: 300 lines

## Intent
Telling what is touching what.

## Scope
- In: `collision.asm`: near, in a blast, the quarter at a point, the quarters within a blast.
- Out: What happens next.

## Target hardware
Box checks and table lookups. Called often, so measured.

## Acceptance criteria
- [ ] The same answer as JavaScript over a grid of points and angles.
- [ ] The cost of a miss and a hit is measured.

## Tests
Inside, outside, on the radius, across edges.

## Documentation
`docs/spectrum.md`.
