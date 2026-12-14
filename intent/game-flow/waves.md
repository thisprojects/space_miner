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
Wave size is capped at 4, which keeps the pool of 8 from overflowing and limits drawing.

## Acceptance criteria
- [ ] A wave arrives only when no asteroids remain.
- [ ] No asteroid appears on top of the ship.

## Tests
Clear screen, size cap, determinism, safe entry.

## Documentation
Wave constants, in `docs/game-flow.md`.
