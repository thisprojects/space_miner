# Ship types

Status: draft
Depends on: movement, fuel, damage, ore (collection)
Estimated size: 450 lines
Replaces: the ship modules intents

## Intent
Four ships that handle differently, so that credits buy a new way to play. One ship is flown at a
time, chosen at the mothership (`game-flow/mothership-shop.md`).

## Scope
- In: a table of ship types, the current ship's figures and outline, loading a type, and the
  figures taking effect: turning, thrust, fuel burn, damage and ore collecting.
- Out: the Fighter's weapons (`weapon-bonus.md`), buying and switching, the Spectrum
  (`port/ship/types.md`).

## The ships
Scout is today's ship and behaves exactly as now. The others are first guesses, to tune by play.

| | Scout | Hauler | Fighter | Tank |
|---|---|---|---|---|
| Turning | 1 step an update | 3/4 | 1 1/2 | 3/4 |
| Thrust | 1 | 3/4 | 1 1/2 | 3/4 |
| Fuel burned while thrusting | 1 an update | 1/2 | 2 | 1 |
| Damage taken | full | full | full | half |
| Ore picked up within | 7 pixels | 16 pixels | 7 pixels | 7 pixels |

- Every outline has 5 points, the nose first and the tails in the same places as now, and stays
  within `SHIP_RADIUS`, so erasing, collision and the line budget are unchanged.
- Hull and tank sizes are the same for all, so the panel bars do not change.
- Top speed and drag are the same for all.
- The ore "magnet" is a wider reach: ore is not pulled towards the ship.

## How it works
- A type is a record: turning in quarter steps, a thrust table of 32 signed bytes (so any
  strength costs no sums in play), fuel burn, damage shift and collect radius. Its outline is
  the 320 bytes of `SHIP_SHAPE`.
- Loading a type copies its record and outline over the current ones. Nothing in play looks at
  the type number.
- Turning adds up quarter steps in one byte of the ship, and turns a step for each 4.
- Half fuel burn takes 1 on every other update of thrust.
- `tools/tables.js` makes the outlines and thrust tables.
- A new game starts in the Scout.

## Target hardware
About 360 bytes for each type, in slow memory on the Spectrum, and about 45 bytes of current
figures in fast memory. A load copies about 360 bytes, once. Play costs a few reads more.

## Acceptance criteria
- [ ] In the Scout, the recorded games play as before.
- [ ] Each figure in the table takes effect for its ship, and only for it.
- [ ] Each outline is drawn, erased and hit correctly at all 32 angles.
- [ ] A fifth type needs one table entry and an outline.

## Tests
Each type's turning, thrust, burn, damage and reach; loading one after another; outlines within
the radius.

## Documentation
The types, and how to add one, in `docs/ship.md`.
