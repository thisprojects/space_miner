# Ship types and shop: port

Status: draft
Depends on: ship/types, weapons/rocket-types, game-flow/mothership-shop, spectrum/slow-ram
Estimated size: 700 lines, in two parts: ships and weapons, then the shop screen

## Intent
The four ships and their shop on the Spectrum, matching the prototype.

## Scope
- In: the type records and outlines in the slow block, loading one into fast memory, the figures
  in the Z80 ship, damage (the Tank's plough and its ore, and the crunch sound), ore and rocket
  routines, and the shop screen, with the ships owned (one byte). The tough asteroids
  (`asteroids/tough.md`: the flag in `damageAsteroid`, the cycle record, the tough wave, the blue
  tint, the two sounds and the panel's TOUGH) are a part of this port, or a port intent of their own.
- Out: the C64.

## Target hardware
- Four types of about 360 bytes (and 3 more each for the rocket: speed, range, blast size,
  `weapons/rocket-types.md`, whose blast and ring tables replace those in fast memory), about 1,450 bytes of the slow block (about 3,200 free: the prototype's
  `SHIP_OUTLINES`, `SHIP_TYPE_TABLE` and `SHIP_PRICES` are marked `jsOnly` in `tools/tables.js` until
  this port; the routine tests keep everything in bank 2, so the port must put them in the slow block).
- The current outline is `SHIP_SHAPE`, already in bank 2, so a load is an `LDIR` over it, and one
  over the current figures. About 8,000 T-states, on the shop screen.
- Fast memory: the current figures and the code that reads them, about 100 bytes of 2,005 free.
- The load and the shop run from the slow block. Play never reads the slow copies.

## Acceptance criteria
- [ ] `STRIKE_REACH` (the rocket's pre-filter) is the ship's speed plus 15, not the constant 19, once a
  faster rocket flies on the Z80.
- [ ] Two Fighter rockets at speed 7 with the laser, in the busiest sky, are timed in Fuse and fit the
  budget (`weapons/rocket-types.md`); if not, the speed cap comes down.
- [ ] Every record matches JavaScript after every update, in each ship.
- [ ] The type records, the load and the shop are between `0x6000` and `0x8000`.
- [ ] The shop screen matches the prototype's picture.
- [ ] Space on the menu's SHIPS line opens it (the line is there already; Space on it does nothing).

## Tests
Fuse: each ship against JavaScript, the screen against its picture, a replay that buys and flies
a second ship, the Tank's plough from front, side and back, and the cost of two Fighter
rockets.

## Documentation
The routines in `docs/spectrum.md`; sizes in `docs/memory.md`.
