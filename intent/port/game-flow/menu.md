# The mothership menu

Status: draft
Depends on: mothership, display (text)
Estimated size: 250 lines

## Intent
Fuel and repairs can be bought, and the ship launched.

## Scope
- In: `menu.asm` and its screen.
- Out: The shop.

## Target hardware
Text drawn once into both screens; only the arrow changes.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.

## Tests
Exact, short and surplus credits.

## Documentation
`docs/spectrum.md`.
