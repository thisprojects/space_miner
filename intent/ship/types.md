# Ship types

Status: done (fleet, shop, plough and rockets, in the browser and on the Spectrum: `port/ship/types.md`)
Depends on: movement, fuel, damage, ore (collection)
Estimated size: 450 lines
Replaces: the ship modules intents

## Intent
Four ships that handle differently, so that credits buy a new way to play. One ship is flown at a
time, chosen at the mothership (`game-flow/mothership-shop.md`).

## Scope
- In: a table of ship types, the current ship's figures and outline, loading a type, and the
  figures taking effect: turning, thrust, fuel burn, damage and ore collecting.
- Out: buying and switching (`game-flow/mothership-shop.md`), the Spectrum
  (`port/ship/types.md`).

## Built in parts
1. `fleet.md`: the figures, outlines, the record and swapping.
2. `game-flow/mothership-shop.md`: buying and flying them.
3. The Tank's plough (below).
4. The ships' rockets (`weapons/rocket-types.md`).
Each has a Spectrum port in `port/ship/types.md`.
A later visual change, new outlines from the reference pictures, is `remodel.md` (agreed, not built).

## The ships
Scout is today's ship and behaves exactly as now. The others are first guesses, to tune by play.
Each has a job (`progression/overview.md`): the Hauler mines, the Tank clears dense asteroids,
the Fighter takes on turrets.

| | Scout | Hauler | Tank | Fighter |
|---|---|---|---|---|
| Turning | 1 step an update | 3/4 | 1/2 | 1 1/2 |
| Thrust | 1 | 3/4 | 5/16 | 1 1/2 |
| Fuel burned while thrusting | 1 an update | 1/2 | 1 1/2 | 2 |
| Damage taken | full | full | full, except at the plough | full |
| Ore picked up within | 7 pixels | 16 pixels | 7 pixels | 7 pixels |
| Rocket speed | 4 pixels an update | 4 | 3 | 6 |
| Rocket range | 90 pixels | 90 | 60 | 127 (the most a byte allows) |
| Rocket blast | radius 12 | 12 | 9 | 15 |

(The rocket figures are set out in `weapons/rocket-types.md`, which has the munitions factory's steps.)

- Every outline has 9 points (8, and the nose again; first 5, changed by `remodel.md`), the nose first, and stays within `SHIP_RADIUS`, so erasing,
  collision and the line budget are unchanged.
- Hull and tank sizes are the same for all, so the panel bars do not change.
- Top speed and drag are the same for all.
- The ore "magnet" is a wider reach: ore is not pulled towards the ship.
- Rockets belong to the ship: there is no rocket type to choose (`progression/overview.md`).

### The Tank's plough
Written up in `plough.md`: a flat front whose two corners break asteroid quarters for free; every
other hit, and **every rocket blast, front included**, hurts in full. The collision test gets a
plough flag and tests the front corners last.

## How it works
- A type is a record: turning in quarter steps, a thrust table of 32 signed bytes (so any
  strength costs no sums in play), fuel burn, the plough flag, collect radius, and its rocket's
  speed, range and blast radius. Its outline is
  the 576 bytes of `SHIP_SHAPE` (320 before `remodel.md`).
- Loading a type copies its record and outline over the current ones. Nothing in play looks at
  the type number.
- Turning adds up quarter steps in one byte of the ship, and turns a step for each 4.
- Half fuel burn takes 1 on every other update of thrust.
- `tools/tables.js` makes the outlines and thrust tables.
- A new game starts in the Scout.

## Target hardware
About 620 bytes for each type (360 before `remodel.md`), in the Spectrum's high block, and about 45 bytes of current
figures in fast memory. A load copies about 620 bytes, once. Play costs a few reads more.

## Acceptance criteria
- [x] In the Scout, the recorded games play as before.
- [x] Each figure in the table takes effect for its ship, and only for it.
- [x] The Tank breaks a quarter with the plough and takes no damage; the same collision from the
  side or behind damages it.
- [x] Each outline is drawn, erased and hit correctly at all 32 angles.
- [ ] A fifth type needs one table entry and an outline. (By design, but not tested.)

## Tests
Each type's turning, thrust, burn, rockets and reach; the plough from the front, side and back; loading one after another; outlines within
the radius.

## Documentation
The types, and how to add one, in `docs/ship.md`.
