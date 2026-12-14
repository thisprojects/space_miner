# Blast and explosion ring

Status: draft
Depends on: rockets, asteroids (damage)
Estimated size: 200 lines

## Intent
A rocket breaks what is near it and shows a ring.

## Scope
- In: The blast in `rocket.asm` and `explosion.asm`.
- Out: Ore release, harm to the ship.

## Target hardware
At most 32 quarter tests, only when a rocket goes off.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.

## Tests
Several asteroids, ring ages, full pool.

## Documentation
`docs/spectrum.md`.
