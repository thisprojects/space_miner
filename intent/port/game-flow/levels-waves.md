# Levels and waves

Status: draft
Depends on: asteroids (movement), foundation (maths)
Estimated size: 300 lines

## Intent
Each level asks for ore, and waves arrive when the sky is clear.

## Scope
- In: the rest of `level.asm` (`level_still_needed` comes with the panel) and `waves.asm`.
- Out: Delivery.

## Target hardware
Adds and shifts only.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] The same seed gives the same levels and waves.

## Tests
Difficulty limits, safe entry, the delay.

## Documentation
`docs/spectrum.md`.
