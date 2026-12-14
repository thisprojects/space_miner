# Fuel

Status: draft
Depends on: ship (movement), display (status panel)
Estimated size: 200 lines

## Intent
Fuel limits how long a trip can last and is a main reason to return.

## Scope
- In: fuel used by thrust, the empty state, fuel shown in the panel.
- Out: refuelling (`game-flow/mothership-return.md`).

## Behaviour
When fuel runs out, a reserve powers everything except thrust. The ship keeps drifting and
can still turn, target, fire and return to the mothership.

## Target hardware
A 16-bit count reduced by a constant while thrusting.

## Acceptance criteria
- [ ] Only thrust uses fuel.
- [ ] With no fuel, thrust does nothing and the other controls work.

## Tests
Use per update, stopping at zero, controls when empty.

## Documentation
Constants, in `docs/ship.md`.
