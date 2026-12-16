# Zones: section overview

Zones extend the mothership. The player picks a starting zone, builds it up with ore, and
carries the progress between games with passwords.

## Design
- There are 6 zones. Each has its own picture and its own set of buildings.
- Each building has levels (0 to 3). Building the next level costs ore and gives a percentage
  discount on one cost, or unlocks something.
- The first three buildings:
  - **Shipyard:** cheaper hull repair, and unlocks new ship types.
  - **Fuel refinery:** cheaper fuel.
  - **Munitions factory:** better rockets and ships (rocket types, ammunition prices).
- The zone screen is mostly static: a picture drawn from lines, with colour to show what has
  been built.
- Building is done from the mothership screen. The starting zone is a pure choice.
- Progress is carried between games by passwords, one for every building built. A game over
  resets everything; the player goes back to a recent password.
- Delivered ore is also kept in a stock, which building spends. Discounts from every zone built
  stack, and the zone screen shows all 6 zones.
- Some zones are contested (`intent/enemies/`): only harder, with turrets, so the starting
  ship struggles. Any zone can be chosen.

## Target hardware
No per-frame cost: these screens run for seconds at a time, so their code and data can sit in
contended RAM (`0x5B00-0x7FFF`, `0xDB00-0xFFFF`; see `docs/memory.md`). Only the discount lookups
that the menu already makes touch bank 2 (about 100 to 300 bytes).

## Build order
1. `buildings.md` (the data and the discount tables)
2. `zone-screen.md`
3. `choose-zone.md`
4. `passwords.md`
