# Rocket blast

Status: done
Depends on: rockets, asteroids (damage), ship (hull damage)
Estimated size: 250 lines

## Intent
The explosion breaks asteroid quarters and endangers a ship that is too close.

## Scope
- In: breaking every quarter within the radius, destroying loose ore there, damaging the
  ship.
- Out: asteroid separation (`asteroids/damage.md`).

## Behaviour
A tough asteroid (`asteroids/tough.md`) is the one exception: a blast breaks none of its quarters.
The blast is centred where the rocket explodes. If it strikes something short of the mark,
the danger area is around that point, not around the marked radius. The basic rocket has a
small radius. Ore released by a blast is not destroyed by that same blast.

## Target hardware
A table or box test on the centre of each quarter, with no square root: at most 32 checks,
only when a rocket explodes. The radius comes from the ship that fired it (`rocket-types.md`).

## Acceptance criteria
- [x] Every quarter within the radius breaks, and no others.

## Tests
Inside, outside and on the radius, several asteroids, across edges.

## Documentation
Blast rules, in `docs/weapons.md`.

The explosion is drawn by `explosions.md`.

## Notes
The ship has no hull yet and there is no ore, so damaging the ship is checked in
`ship/damage.md` and destroying loose ore in `ore/ore-pieces.md`.
