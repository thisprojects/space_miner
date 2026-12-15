# Rockets

Status: done
Depends on: laser, asteroids (collision)
Estimated size: 350 lines

## Intent
Rockets fly to the mark and go off.

## Scope
- In: `rocket.asm`: aim, step, strike and launch.
- Out: The blast.

## Target hardware
A Bresenham step for each pixel, 4 to an update, each tested. Likely the dearest logic.

## Acceptance criteria
- [x] The routine leaves the same record bytes as JavaScript.
- [x] The cost of 4 rockets among 8 asteroids is measured (then the pool cut to 2).

## Tests
All directions, shortest way, range, near-side hits.

## Documentation
`docs/spectrum.md`.
