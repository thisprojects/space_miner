# The targeting laser

Status: done
Depends on: ship (movement), display (dots)
Estimated size: 200 lines

## Intent
The cursor can be moved and leaves a mark.

## Scope
- In: `laser.asm`, wired into the main loop.
- Out: Rockets.

## Target hardware
A few byte adds.

## Acceptance criteria
- [x] The routine leaves the same record bytes as JavaScript.
- [x] With the laser on the ship only drifts.

## Tests
First placing, moving, wrapping.

## Documentation
`docs/spectrum.md`.
