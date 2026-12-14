# Asteroids on the move

Status: draft
Depends on: foundation, ship (movement)
Estimated size: 250 lines

## Intent
Asteroids spawn, drift and turn around the ship.

## Scope
- In: `asteroid.asm` spawn and update, wired into the main loop.
- Out: Damage, waves.

## Target hardware
At most 8 records. Uses `motion.asm`.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] The same seed gives the same asteroids.

## Tests
Spawning, spin in both directions, full pool.

## Documentation
`docs/spectrum.md`.
