# Fleet: ship figures, outlines and swapping

Status: done in the browser, and on the Spectrum (`port/ship/types.md`)
Depends on: ship (movement, fuel, input), ore (collection), types (the figures table)
Estimated size: 450 lines, in the browser; the Spectrum is `port/ship/types.md`
Part of: `types.md`, which is built in parts: this one, then the shop
(`game-flow/mothership-shop.md`), then the Tank's plough, then the ships' rockets
(`weapons/rocket-types.md`).

## Intent
The four ships exist as data: each turns, thrusts, burns fuel and picks up ore in its own way, and
has its own outline. The player can own several and fly any one of them. Nothing here lets the
player buy or choose yet: the shop does.

## Scope
- In: a `Fleet` record (ships owned, the ship flown, its figures), the type table and outlines
  made by `tools/tables.js`, loading a type, the ship's turning, thrust and fuel burn and the ore
  reach reading the figures, and tests.
- Out: the shop and its screen, the plough, rockets, the Spectrum.

## The figures (from `types.md`, first guesses)
| | Scout | Hauler | Tank | Fighter |
|---|---|---|---|---|
| Turning, in quarter steps an update | 4 | 3 | 2 | 6 |
| Thrust, times the Scout's | 1 | 3/4 | 5/16 | 1 1/2 |
| Fuel burned while thrusting, in halves | 2 | 1 | 3 | 4 |
| Ore picked up within, pixels | 7 | 16 | 7 | 7 |

Outlines, nose first, 4 distinct points as the Scout's (angle 0 points up):

| Ship | Shape | Points |
|---|---|---|
| Scout | the present dart | (0,-8) (6,7) (0,4) (-6,7) |
| Hauler | short and wide | (0,-6) (8,6) (0,4) (-8,6) |
| Tank | a flat front, the plough (`plough.md`; first a wedge (0,-7) (7,7) (0,7) (-7,7)) | (-4,-7) (4,-7) (7,7) (-7,7) |
| Fighter | a long thin dart | (0,-9) (4,8) (0,2) (-4,8) |

All stay within `SHIP_RADIUS`. **These are the first shapes: `remodel.md` replaced them with 8-point outlines** (Scout, Hauler, Tank and Fighter as in its table), so every outline is 9 points of 576 bytes and a type's row is 43 bytes (with 4 hit vertices).

## How it works
- **Scout is unchanged.** Its figures reproduce today's constants exactly, so the recorded games
  and every existing test play the same.
- **The record** (`FLEET_*` in `structs.js`): ships owned (a bit each), the ship flown, its turning,
  fuel burn and reach, and its 32-byte thrust table: 37 bytes. The table is each type's sine
  thrust, scaled, in whole units, so play does no sums.
- **Turning** adds the type's quarter steps to a byte of the ship (`SHIP_TURN`) while one turn key
  is held, and turns a step for each 4. **Fuel** adds the type's halves to `SHIP_BURN` and burns 1
  for each 2. Both use bytes the ship record already had spare.
- **Loading a type** copies its figures into the fleet record and its outline over `SHIP_SHAPE`,
  the table drawing and collision already read, so neither knows about types. (The table is
  written only by `Fleet.load`, as the Z80 will copy over it.)
- **Swapping** is free, repairs nothing, and keeps fuel, hull, cargo and credits: it changes
  figures and outline only. Only an owned ship can be flown.
- A new game owns the Scout alone and flies it.

## Target hardware
Four rows of 35 bytes and four outlines of 320 bytes, all slow-block data (about 1,420 bytes; since `remodel.md`, 43 and 576 bytes, about 2,480, in the Spectrum's high block), and
a 37-byte record in fast memory (49 bytes now). A load copies about 355 bytes, on the shop screen. Play reads three
more bytes and a table; the thrust is one lookup, as now.

## Acceptance criteria
- [x] In the Scout, the recorded games and all earlier tests play as before.
- [x] Each type's turning, thrust, fuel burn and ore reach follow the table, for it alone.
- [x] Each outline is drawn, erased and collided with within `SHIP_RADIUS` at all 32 angles.
- [x] Swapping changes no fuel, hull, cargo or credits, and only owned ships can be flown.
- [x] A new game owns the Scout alone.

## Tests
Each figure for each ship; the thrust tables against the sine table; outlines within the radius;
swapping; a new game.

## Documentation
The figures and how to add a ship, in `docs/ship.md`.
