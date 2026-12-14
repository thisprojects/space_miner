# Asteroid records and movement

Status: draft
Depends on: foundation (structs, pools, random numbers), shapes
Estimated size: 350 lines

## Intent
Asteroids exist in a fixed pool, drift, wrap at the screen edges and rotate slowly.

## Scope
- In: record layout, pool of 8, spawning one asteroid, position and angle update.
- Out: drawing, damage, waves.

## Target hardware
The record holds position, velocity, angle, spin timing, a 4-bit mask of the sections
present and one byte naming the outline of each quarter (2 bits each). It fits in 16 bytes.
The update uses adds only. Slow rotation changes the angle once every few updates.

## Acceptance criteria
- [ ] Position and angle wrap as 8 and 16 bit values would.
- [ ] The same seed gives the same asteroids and movement.
- [ ] Spawning into a full pool does nothing.

## Tests
Wrapping at each edge, angle wrap, determinism, full pool.

## Documentation
Record layout, in `docs/asteroids.md`.
