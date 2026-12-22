# Buildings and discounts

Status: done. Since 2026-12-21 BUILD is locked in ZETA, EPSILON and DELTA until a level with turrets has been finished there
(`enemies/contested-zones.md`).
Depends on: game-flow (mothership menu), ore (collection)
Estimated size: 500 lines, in the browser. The Spectrum is a port intent of its own.

## Intent
The ore collected builds up the current zone, which makes fuel and repairs cheaper and, later,
puts ships on sale.

## Scope
- In: 3 buildings of 3 levels in each of 6 zones, the ore stock, a building screen reached from a
  new BUILD line of the mothership menu, and the discounts.
- Out: moving between zones (`choose-zone.md`; until then everything is in the first zone, ALPHA), what the ships
  and rockets do, the Spectrum.

## The buildings
| Building | Each level | Effect |
|---|---|---|
| Shipyard | cheaper hull repair | cheaper ships (`game-flow/mothership-shop.md`) |
| Fuel refinery | cheaper fuel | |
| Munitions factory | better rockets for every ship, a notch every third level in all (speed, range, blast size) | `weapons/rocket-types.md` |

## The ore stock
Every piece delivered pays credits as now, counts towards the level as now, **and** joins a stock
(a count for each type, 4 digits, stopping at 9999). Building spends from the stock.

## Costs
A building favours one ore type: the shipyard type 1, the refinery type 2, the factory type 3.
The same in every zone, to tune by play.

| Level | Favoured type | Each other type | Pieces |
|---|---|---|---|
| 1 | 6 | 2 | 12 |
| 2 | 12 | 4 | 24 |
| 3 | 19 | 7 | 40 |

A zone takes 228 pieces and all six 1,368: roughly 30 game levels.

## Discounts
One press of BUY FUEL or REPAIR HULL gives 8 points for 8 credits now. A discount means fewer of
the 8 are charged for, so no price needs a fraction:

| Levels built, all zones | 0 | 1-2 | 3-5 | 6-10 | 11-15 | 16-18 |
|---|---|---|---|---|---|---|
| Credits for 8 points | 8 | 7 | 6 | 5 | 4 | 3 |

Fuel counts refinery levels and repair counts shipyard levels. A press that buys fewer than 8
points charges for them first, so small top-ups are not free.

## The screen
A table with the four ores as its columns, their icons shown once at the top. The first row is
the ore in stock. Each building has a line with its graphic, name and level, and under it a row of
what its next level takes in the same columns (COST), or COMPLETE. Each ore's column is its own
colour. The screen covers the status panel, with a blank row between lines. W and S choose, Space builds, and a BACK line returns to the mothership menu. Each building has
its graphic beside its name, outlined until built and coloured after (`choose-zone.md`).

## Target hardware
No multiply or divide: costs and prices are generated tables. State is 18 bytes of levels and 8 of
stock. Nothing runs per frame, so the screen can live in slow memory.

## Acceptance criteria
- [x] A level cannot be built without enough of all four ores, and cannot be skipped.
- [x] Delivered ore joins the stock, and building spends exactly its cost.
- [x] The prices fall as in the table, and are shown on the mothership screen.
- [x] A zone with all three buildings at level 3 is complete.
- [x] A new game has an empty stock and nothing built.

## Tests
Exact, too little and spare ore; every level of every building; each step of the price table;
partial buys; game over.

## Documentation
Costs and discounts, in `docs/game-flow.md`.
