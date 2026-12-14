# Harm to the ship

Status: draft
Depends on: weapons (blast), ship (condition)
Estimated size: 250 lines

## Intent
Collisions and blasts wear down the hull.

## Scope
- In: `damage.asm`, the debris record and drawing, and the red flash.
- Out: Game over.

## Target hardware
At most 8 box checks, then up to 4 points.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] One crash counts once.

## Tests
Each hull point, blasts, the safe time, destruction.

## Documentation
`docs/spectrum.md`.
