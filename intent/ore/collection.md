# Collecting ore

Status: draft
Depends on: ore-pieces, ship (movement)
Estimated size: 200 lines

## Intent
The player flies into ore to pick it up.

## Scope
- In: ship and ore box check, a carried count per type, losing carried ore on death.
- Out: delivery and credits (`game-flow/`).

## Target hardware
At most 8 box checks per update. There is no cargo limit; each of the four
counts is 4 decimal digits in 2 bytes, so it can be shown without dividing.

## Acceptance criteria
- [ ] Touching ore removes it and adds to the right count.
- [ ] Destruction of the ship clears all carried counts.

## Tests
Hits and near misses, including across edges; counts above 255; death.

## Documentation
Collection rules, in `docs/ore.md`.
