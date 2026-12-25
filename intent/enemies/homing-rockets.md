# Enemy homing rockets

Status: done, in the browser and on the Spectrum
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
- [x] A rocket turns toward the ship and can be outrun or dodged.
- [x] It breaks an asteroid quarter it strikes, and damages the ship.
- [x] It ends at its lifetime. No more than 2 exist at once.
- [x] Records match between JavaScript and Z80 after every update.

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing).

## Tests
Steering for all angle differences, hits on ship and asteroid, lifetime; the Fuse replay
and a timed recorded game.

## Documentation
`docs/weapons.md` and `docs/spectrum.md`.

## Parts
1. Browser: `js/game/enemyrocket.js`, the pool, steering, hits, drawing, the recorded game with placed rockets.
2. Spectrum: `z80/game/enemyrocket.asm`, with its size reported first against the 841 bytes free.

## As built: part 1 (browser)
`js/game/enemyrocket.js`, with `ENEMY_ROCKET_*` in `structs.js` and the constants (and the same EQUs for the
Z80), `drawEnemyRocket` in `render.js`, the pool in `Game` (updated after `blastShip`, cleared by `clearSpace`),
`tests/enemyrocket.test.js` (18 tests). What differs from the plan above:
- **Aiming uses shift thresholds, not a table:** four comparisons against shifts of the larger side. Accurate to
  a step from 8 pixels away.
- **A hit ship loses one of each ore too** (`harm`, as in a collision).
- **A struck asteroid quarter drops no ore.**
- **Movement is the ore's** (8.8 position and velocity, `move`), at 3 times `SIN_TABLE`; only the velocity
  changes when it turns. The record is 16 bytes: flags, x, y, dx, dy, angle, life left, turn wait.
- **The tail dot** is the high byte of the velocity behind the head, so it is 2 behind going up and 1 going down
  (floor of a negative number): only the picture, and the same on the Z80.
- Values to tune by play: turn every 3, life 100, damage 16, hit radius 6.

## As built: part 2 (Spectrum)
`z80/game/enemyrocket.asm`, `render_enemy_rocket` (`render.asm`), `draw_enemy_rockets` (`draw.asm`), the pool
`enemy_rockets` in `main.asm` (and `game-records.asm`/`game-records.js`, where the records tests find it), the update
in `game_play` after `damage_blast_ship`, and the clearing in `game_clear_space`. `docs/spectrum.md` has the detail.
- **Size: 633 bytes of the fast block, not 350** (14,263 to 14,896): the aiming took about 120, the hit tests about
  130, the draw about 70, and the pool 32. **208 bytes were left**; the code
  has since moved to bank 0 (`spectrum/bank-code.md`), leaving 643.
- **Time:** two rockets cost 3,000 (no asteroids) to 7,400 (8 asteroids) T-states an update, and 3,300 to draw: about
  1,500 to 3,700 a rocket against the 2,000 to 3,000 aimed for, higher with a full sky.
- **Tests** (`tests/spectrum/enemyrocket.fuse.js`, plus the drawing and its timing in `render.fuse.js`): everything
  matches JavaScript; mutating the Z80 makes the flight test fail. The whole-game files (`states`, `replay`,
  `budget`, `asteroid`, `ship`, `condition`) now include the module and the `enemy_rockets` record.
- **What this means for the rest:** the turret (a record of about 16 bytes, a shape, a fire timer, placement,
  drawing) will not fit in 208 bytes with its rockets' launch. Moving cold code out of bank 2, or building paged
  banks, is the next decision, before turrets (see the overview).

## Open questions
- Where the code goes if bank 2 is too small (see the overview).
- Turn rate, speed, lifetime and damage: tune by play.
