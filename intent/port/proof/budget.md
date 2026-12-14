# Whole game timing

Status: draft
Depends on: replay
Estimated size: 200 lines

## Intent
Know whether the game fits 25 updates a second.

## Scope
- In: T-states for the busiest updates, and the limits in `CLAUDE.md` set from them.
- Out: Optimising.

## Target hardware
Replaces the 30,000 T-state estimate for game logic. Sound is still to add.

## Acceptance criteria
- [ ] The worst and typical update are measured with contention on the 128K.
- [ ] Any update over 141,800 T-states is listed with its cause.

## Tests
The recorded games, timed.

## Documentation
`docs/spectrum.md`.
