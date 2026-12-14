# Fuel and hull

Status: draft
Depends on: movement, display (panel)
Estimated size: 200 lines

## Intent
Thrust uses fuel and the ship can be damaged and relaunched.

## Scope
- In: Fuel use, the bar value, damage, destruction and relaunch.
- Out: What causes damage.

## Target hardware
A 16-bit count and a byte.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] The panel bars follow fuel and hull.

## Tests
Empty tank, last point of hull, relaunch.

## Documentation
`docs/spectrum.md`.
