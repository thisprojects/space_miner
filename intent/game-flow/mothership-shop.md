# Mothership shop

Status: draft
Depends on: mothership-menu, ship (modules), weapons (rocket types)
Estimated size: 250 lines

## Intent
The player spends credits on rocket ammunition and ship modules.

## Scope
- In: buying ammunition, buying and fitting modules, on the mothership screen.
- Out: what modules and rockets do.

## Target hardware
A text screen using the 8x8 font. Prices are constants in the type tables.

## Acceptance criteria
- [ ] Nothing can be bought without enough credits.
- [ ] Modules can be fitted only into a free slot.

## Tests
Exact, insufficient and surplus credits; full slots.

## Documentation
Prices, in `docs/game-flow.md`.

## Open questions
Prices.
