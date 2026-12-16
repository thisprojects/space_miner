# Buildings and discounts

Status: draft
Depends on: game-flow (mothership menu), ore (collection)
Estimated size: 300 lines

## Intent
Each zone has buildings that can be built up in levels with ore. A built level discounts a
cost or unlocks something.

## Scope
- In: a table of buildings (6 zones, about 4 buildings each, levels 0 to 3), the ore each
  level costs, building a level from the mothership screen, and discounts applied to fuel
  and repair prices.
- Out: what ship types and rocket types do (`intent/ship/modules.md`, `weapons/rocket-types.md`).
  The picture (`zone-screen.md`).

## Behaviour
- State is 2 bits a building, kept in a fixed array of bytes.
- A discount is a percentage. With no divide, each price is a table with one entry per
  level, in decimal digits, produced by the table generator.
- Delivery pays credits as now and also adds each piece to an ore stock (a count for each of
  the 4 types, 4 digits each). Building a level spends from the stock and fails if there
  is not enough. The stock starts empty, and is not kept in a password.
- Discounts from every zone stack: the price is the base price less the sum of the discounts
  of all built levels, never below a floor (`MIN_PRICE_PERCENT`). The mothership screen
  shows the total discount.

## Target hardware
No multiply or divide. State is about 24 bytes; each discounted price is about 4 entries.

## Acceptance criteria
- [ ] A level cannot be built without enough ore, and cannot skip a level.
- [ ] Fuel and repair prices fall as the refinery and shipyard are built up.
- [ ] Delivered ore is added to the stock, and building spends from it.
- [ ] The prices match in JavaScript and Z80.

## Tests
Exact, insufficient and surplus ore; every level of every building; the price tables.

## Documentation
Building costs and discounts, in `docs/game-flow.md`.

## Open questions
- With discounts stacking over all zones, the starting zone matters mainly for its picture,
  its turrets and where the player builds first. Check by play that the choice still means
  something, and whether the stacked discount needs a cap.
- The fourth building in each zone, and the costs and percentages (tune by play).
