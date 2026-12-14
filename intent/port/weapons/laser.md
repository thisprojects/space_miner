# The targeting laser

Status: draft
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
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] With the laser on the ship only drifts.

## Tests
First placing, moving, wrapping.

## Documentation
`docs/spectrum.md`.
