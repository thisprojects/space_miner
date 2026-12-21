# Turrets

Status: part 1 (browser) done 2026-12-21; part 2 (Spectrum) not built, its logic going in bank 0 (`spectrum/bank-code.md`)
Depends on: homing-rockets, weapons (blast), asteroids (damage)
Estimated size: part 1 (browser) about 300 lines, part 2 (Spectrum) about 300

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

## As built, part 1 (2026-12-21)
`js/game/turret.js`: `createTurrets`, `placeTurret`, `updateTurrets`, `blastTurrets`, `collideTurrets`; the record is 8 bytes
(`TURRET_*`), not 16. Rockets stop on a turret through `Rocket.strikes`. First figures, to tune by play: 2 hits, range 80,
every 75 to 106 updates. Settled while building:
- The timer waits at nothing while the ship is out of range or both enemy rockets are in flight.
- The blast **or** the 6-pixel strike box counts, so a rocket that goes off on a corner of the box always hits.
- Ramming hurts the ship, plough or not, and not the turret.
- The barrel is the quarter of the circle from `aimAt(...) >> 3`, stored by the update, so the drawing needs no ship.
- No sound of its own: the ring of a destroyed one is heard as any explosion.
- Until zones place them, **T** in the browser puts one in.

## For part 2
- In bank 0: the update, the blast and the crash checks. In bank 2: the pool (16 bytes), the drawing, the "any turret" checks
  and the stubs (22 bytes each).
- The player's rocket checks for a turret **at every pixel of its flight**, in bank 2 (a stub each pixel would be far too slow):
  look at the two flag bytes once per rocket before the pixel loop.
- `TURRET_SHAPE` and the barrel offsets move from `render.js` into `tools/tables.js`.

## Open questions
- Hit points (first guess 2, so two blasts), range and fire interval: tune by play.
- A turret is not in any zone before `contested-zones.md`: it is placed by a test, or by **T** in the browser.
- Decided (2026-12-20): a destroyed turret pays no credits. Destroying them is the Fighter's job, not income.
- Colour: red, as the other things that hurt the ship.
