# Turrets

Status: draft
Depends on: homing-rockets, weapons (blast), asteroids (damage)
Estimated size: 400 lines

## Intent
A fixed enemy that fires at the ship and can be destroyed.

## Scope
- In: a pool of 2 turrets, placed by the zone, a fire timer, firing a homing rocket, damage
  from the player's rockets and blasts, destruction, drawing.
- Out: which zones have them (`contested-zones.md`).

## Behaviour
- A turret has a position, hit points and a timer. When the timer reaches zero and the ship is
  within `TURRET_RANGE`, it fires a homing rocket. The interval has some
  jitter from our random generator.
- A player's rocket that strikes it, or a blast that reaches it, takes hit points. At
  zero it is destroyed and shows an explosion ring.
- Asteroids pass over turrets and do not harm them. The ship colliding with one hurts the ship
  as a collision does.
- A destroyed turret stays gone until the next level, when it is placed again
  (`contested-zones.md`).

## Target hardware
- The base is a fixed shape (a short line outline) plus one dot for the barrel pointing at the
  ship's quarter, so there is no angle table. About 20 bytes of shape and 16 bytes a record.
- Hit tests use `collision_in_blast` and the rocket strike check, as asteroids do.
- Aim for about 3,000 T-states a turret to draw and update; measure it.

## Acceptance criteria
- [ ] A turret fires only with the ship in range, never faster than its interval.
- [ ] Two blasts, or its hit points, destroy it.
- [ ] Records match between JavaScript and Z80.

## Tests
Fire timing, range, damage and destruction; the Fuse replay and timing.

## Documentation
`docs/weapons.md` and `docs/spectrum.md`.

## Open questions
- Hit points, range and fire interval: tune by play.
