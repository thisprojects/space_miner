# Zones: section overview

Zones extend the mothership. The player picks a starting zone, builds it up with ore, moves on
to others, and carries the progress between games with passwords.

## Design
- There are 6 zones, each with its own set of buildings. The map shows what is built in each.
- Each building has levels (0 to 3). Building the next level costs ore and gives a percentage
  discount on one cost, or unlocks something.
- The three buildings:
  - **Shipyard:** cheaper hull repair and cheaper ships.
  - **Fuel refinery:** cheaper fuel.
  - **Munitions factory:** better rockets for every ship, a step for each level
    (`weapons/rocket-types.md`).
  Ships go on sale when a zone is completed, not at a building level (`progression/overview.md`).
- The zone map is mostly static: lines, and a graphic for each building, outlined until built
  and coloured after. There is no separate picture of each zone.
- Building is done from the mothership screen. The starting zone is a pure choice.
- The zones open in order, ALPHA first: completing one opens the next (`progression/overview.md`).
  The player can move to any open zone at any time, from the mothership. A zone has no last
  level, so it can be farmed. Each zone has a title screen (`zone-screens.md`).
- A zone is complete once all its buildings are built, and completing all 6 wins the game.
- Progress is carried between games by passwords: buildings, open zones, ships owned. One is
  shown whenever a zone is completed. A game over resets to the last password: the game holds the latest one and offers CONTINUE (`continue.md`).
- Delivered ore is also kept in a stock, which building spends. Discounts from every zone built
  stack, and the map shows all 6 zones.
- Every zone has turrets (`intent/enemies/contested-zones.md`), much tougher in the last three, where the Fighter is
  needed. Zones open in order (`intent/progression/`).

## Target hardware
No per-frame cost: these screens run for seconds at a time, so their code and data can sit in
contended RAM (`0x5B00-0x7FFF`, `0xDB00-0xFFFF`; see `docs/memory.md`). Only the discount lookups
that the menu already makes touch bank 2 (about 100 to 300 bytes).

## Build order
1. `buildings.md` (the data, the ore stock, the building menu and the discounts): done, in the
   browser
2. `choose-zone.md` (the zone map, for choosing at the start and moving): done, in the browser
   then `big-icons.md` (16x16 building icons on the map): done, on both versions
3. Then `progression/overview.md` sets the order of the rest: open and closed zones, the ships
   (`ship/types.md`) and the shop (`game-flow/mothership-shop.md`), zone title screens, `passwords.md`
