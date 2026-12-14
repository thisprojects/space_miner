# First four modules

Status: draft
Depends on: modules, fuel, damage, movement, ore (collection)
Estimated size: 350 lines

## Intent
Four modules give the player different loadouts.

## Scope
- In: shield (less hull damage), fuel tank (more fuel), engine (more thrust or faster
  turning), ore magnet (pulls nearby ore to the ship).
- Out: further modules.

## Target hardware
Effects change constants or use shifts. The magnet checks at most 8 ore pieces per update.

## Acceptance criteria
- [ ] Each effect applies only while its module is fitted.

## Tests
Each module fitted and not fitted.

## Documentation
Effects and tuning constants, in `docs/ship.md`.

## Open questions
Exact strengths, and whether the engine improves thrust, turning or both.
