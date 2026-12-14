# Level requirements

Status: draft
Depends on: foundation (random numbers)
Estimated size: 250 lines

## Intent
Each level asks for a random amount of each ore type.

## Scope
- In: choosing the amounts, tracking delivered against required, raising difficulty each
  level (more ore, faster asteroids, bigger waves).
- Out: delivery, payment.

## Target hardware
Each amount is a minimum plus random low bits, so no divide is needed. The range comes from
tunable constants. Ore types are random, so waves keep arriving until the level is
complete, or it could become impossible.

## Acceptance criteria
- [ ] The same seed gives the same requirements.
- [ ] Every level can be completed.

## Tests
Range limits, determinism, difficulty at each level.

## Documentation
Constants and how to tune them, in `docs/game-flow.md`.

## Open questions
How fast each value grows, and where it stops.
