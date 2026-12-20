# Enemy homing rockets

Status: draft, reviewed (not built)
Depends on: weapons (rockets, blast), asteroids (damage), foundation (tables)
Estimated size: part 1 (browser) about 300 lines, part 2 (Spectrum) about 350

## Intent
A turret's rocket chases the ship, and can be dodged.

## Scope
- In: a pool of 2 enemy rockets, steering towards the ship, moving, hitting the ship or an
  asteroid, and a lifetime.
- Out: the turret that fires them (`turrets.md`).

## Behaviour
- Each update the rocket finds an angle (0 to 31) to the ship, and turns one step towards
  it. It turns only every `ENEMY_TURN_EVERY` updates, so it cannot corner as the ship does.
  It moves at a speed below the ship's top speed, so the ship can outrun it.
- The angle comes from the signs of dx and dy and a comparison of their sizes by shifts, with a
  small table. No multiply, divide or square root. The distances are the shorter way round,
  as everywhere else.
- It ends after `ENEMY_ROCKET_LIFE` updates, or when it hits.
- On the ship it takes `ENEMY_ROCKET_DAMAGE` from the hull. On an asteroid it breaks the
  quarter it strikes. Either way it ends in a small flash, not the full blast ring (a ring
  costs about 10,800 T-states).
- Rockets pass over ore and other rockets, and over the turret that fired them.

- A turret's rocket starts at the turret and aims at the ship when fired; the steering then follows the ship.
- The aiming routine is shared (`enemy_aim`, see the overview).
- Sound: a launch sound, which can reuse `EFFECT_LAUNCH` at a lower priority, and the hit sound the ship already has
  (`EFFECT_HIT`); no new effect unless play shows one is needed (each costs 8 bytes of bank 2).

## Target hardware
- Drawn as 2 dots (a pair in the direction of travel), using the dot list. They are erased as
  dots, with no boxes, and the cell is tinted red. No shape tables.
- Hit tests use `collision_near`. Asteroids are checked from a short list of those near, as
  `rocket_gather` does for the player's rockets.
- Aim for about 2,000 to 3,000 T-states a rocket in flight; measure it.

## Acceptance criteria
- [ ] A rocket turns toward the ship and can be outrun or dodged.
- [ ] It breaks an asteroid quarter it strikes, and damages the ship.
- [ ] It ends at its lifetime. No more than 2 exist at once.
- [ ] Records match between JavaScript and Z80 after every update.

## Tests
Steering for all angle differences, hits on ship and asteroid, lifetime; the Fuse replay
and a timed recorded game.

## Documentation
`docs/weapons.md` and `docs/spectrum.md`.

## Parts
1. Browser: `js/game/enemyrocket.js`, the pool, steering, hits, drawing, the recorded game with placed rockets.
2. Spectrum: `z80/game/enemyrocket.asm`, with its size reported first against the 841 bytes free.

## Open questions
- Where the code goes if bank 2 is too small (see the overview).
- Turn rate, speed, lifetime and damage: tune by play.
