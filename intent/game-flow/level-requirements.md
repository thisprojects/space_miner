# Level requirements

Status: done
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
- [x] The same seed gives the same requirements.
- [x] Every level can be completed.

## Tests
Range limits, determinism, difficulty at each level.

## Documentation
Constants and how to tune them, in `docs/game-flow.md`.

## Decisions
Difficulty rises one step per level and stops at level 16. The rules and constants are in
`docs/game-flow.md`.
