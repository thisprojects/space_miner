# Collecting ore

Status: done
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
- [x] Touching ore removes it and adds to the right count.
- [x] All carried counts can be cleared, for when the ship is destroyed.

## Tests
Hits and near misses, including across edges; counts above 255; death.

## Documentation
Collection rules, in `docs/ore.md`.

## Notes
The ship cannot be destroyed yet, so losing the cargo then is checked in `ship/damage.md`.
