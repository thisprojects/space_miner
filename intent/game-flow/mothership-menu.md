# Mothership menu

Status: draft
Depends on: mothership-return, ship (modules), weapons (rocket types)
Estimated size: 450 lines

## Intent
One screen, after every return, where the player spends credits and launches again.

## Scope
- In: delivery summary, refuel, repair, rocket ammunition, buying and fitting modules,
  launch.
- Out: what modules and rockets do.

## Target hardware
A text screen using the 8x8 font. Prices are constants in the type tables.

## Acceptance criteria
- [ ] The player chooses how much to refuel and repair.
- [ ] Nothing can be bought without enough credits, and credits never go below zero.
- [ ] The free fuel is always given.

## Tests
Exact, insufficient and surplus credits; full slots.

## Documentation
Menu controls and prices, in `docs/game-flow.md`.

## Open questions
Prices. If this looks likely to pass 1,000 lines, split buying into its own intent.
