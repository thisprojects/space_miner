# Zones: section overview

Zones extend the mothership. The player picks a starting zone, builds it up with ore, moves on
to others, and carries the progress between games with passwords.

## Design
- There are 6 zones, each with its own set of buildings. The map shows what is built in each.
- Each building has levels (0 to 3). Building the next level costs ore and gives a percentage
  discount on one cost, or unlocks something.
- The three buildings:
  - **Shipyard:** cheaper hull repair, and sells ships: the Hauler at level 1, the Fighter at
    level 2, the Tank at level 3.
  - **Fuel refinery:** cheaper fuel.
  - **Munitions factory:** better rockets and ships (rocket types, ammunition prices).
- The zone map is mostly static: lines, and a graphic for each building, outlined until built
  and coloured after. There is no separate picture of each zone.
- Building is done from the mothership screen. The starting zone is a pure choice.
- The player can move to another zone at any time, from the mothership.
- A zone is complete once all its buildings are built, and completing all 6 wins the game.
- Progress is carried between games by passwords, one for every building built. A game over
  resets everything; the player goes back to a recent password.
- Delivered ore is also kept in a stock, which building spends. Discounts from every zone built
  stack, and the map shows all 6 zones.
- Some zones are contested (`intent/enemies/`): only harder, with turrets, so the starting
  ship struggles. Any zone can be chosen.

## Target hardware
No per-frame cost: these screens run for seconds at a time, so their code and data can sit in
contended RAM (`0x5B00-0x7FFF`, `0xDB00-0xFFFF`; see `docs/memory.md`). Only the discount lookups
that the menu already makes touch bank 2 (about 100 to 300 bytes).

## Build order
1. `buildings.md` (the data, the ore stock, the building menu and the discounts): done, in the
   browser
2. `choose-zone.md` (the zone map, for choosing at the start and moving): done, in the browser
   then `big-icons.md` (16x16 building icons on the map): done, on both versions
3. Then the ships (`ship/types.md`) and the shop (`game-flow/mothership-shop.md`)
4. `passwords.md`
