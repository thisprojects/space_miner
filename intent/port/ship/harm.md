# Harm to the ship

Status: draft
Depends on: weapons (blast), ship (condition), display (dots)
Estimated size: 300 lines

## Intent
Collisions and blasts wear down the hull. A collision also throws debris and flashes the ship.

## Scope
- In: `damage.asm`, `debris.asm`, debris drawing and the ship's red flash.
- Out: Game over.

## Target hardware
At most 8 box checks, then up to 4 points. Debris is 8 streaks of dots from the generated
`DEBRIS` table. The flash colours the cells around the ship.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] One crash counts once.
- [ ] A collision, and not a blast, shows debris and the flash, as in JavaScript.

## Tests
Each hull point, blasts, the safe time, destruction, debris ages, flash timing.

## Documentation
`docs/spectrum.md`.
