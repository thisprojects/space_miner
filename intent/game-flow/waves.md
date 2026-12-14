# Asteroid waves

Status: draft
Depends on: asteroids (movement), level-requirements
Estimated size: 150 lines

## Intent
A new group of asteroids arrives each time the screen is clear.

## Scope
- In: detecting a clear screen, wave size and speed for the level, entry from the edges.
- Out: asteroid behaviour.

## Target hardware
Wave size is capped at 3, set by the Spectrum timing (`spectrum/timing.md`). Difficulty can
raise the size from 1 or 2 up to that. Three asteroids split into at most 6 pieces, within
the pool of 8.

## Acceptance criteria
- [ ] A wave arrives only when no asteroids remain.
- [ ] No asteroid appears on top of the ship.

## Tests
Clear screen, size cap of 3, determinism, safe entry.

## Documentation
Wave constants, in `docs/game-flow.md`.
