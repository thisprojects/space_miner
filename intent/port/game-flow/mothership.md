# Returning and delivering

Status: draft
Depends on: states, ore (collection)
Estimated size: 300 lines

## Intent
M brings the ship home and pays for the ore.

## Scope
- In: The countdown and `mothership.asm`.
- Out: The menu.

## Target hardware
Credits are added a piece at a time, on one update. That update may run long: measure it.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] A delivery of 999 pieces does not hang the game.

## Tests
Payment, bonus, controls locked, destruction.

## Documentation
`docs/spectrum.md`.
