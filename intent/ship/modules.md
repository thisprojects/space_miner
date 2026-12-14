# Ship modules

Status: draft
Depends on: foundation (structs and pools)
Estimated size: 200 lines

## Intent
The player can change parts of the ship. New module types must be easy to add.

## Scope
- In: a `modules` array of 2 slots, one struct / class per module type, fitting and removing,
  the list of owned modules.
- Out: what each module does (`module-effects.md`), buying (`game-flow/`).

## Target hardware
No closures or run-time allocation. Each slot holds a type number that selects its routines
and price from a table, which becomes a jump table in Z80.

## Acceptance criteria
- [ ] No more than 2 modules are fitted, and none twice.
- [ ] Swapping owned modules at the mothership is free.
- [ ] A new type needs one struct / class and one table entry.

## Tests
Full slots, duplicates, swapping.

## Documentation
How to add a module, in `docs/ship.md`.
