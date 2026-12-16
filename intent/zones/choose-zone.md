# Choosing the starting zone

Status: draft
Depends on: zone-screen, game-flow (states)
Estimated size: 250 lines

## Intent
Before a game, the player picks one of the 6 zones, and sees how built up it is.

## Scope
- In: a new state between the title and playing, a cursor over 6 zones, the zone's picture,
  and starting the game there.
- Out: building (`buildings.md`) and passwords (`passwords.md`).

## Behaviour
- The title leads to the zone screen. Left and right (A and D) change zone, Space starts.
- The zone chosen sets the starting level, the discounts that apply, and whether it is
  contested (`intent/enemies/contested-zones.md`).
- Every zone can be chosen at any time. A contested zone is only harder: its turrets and
  waves are tuned so the starting ship struggles.
- The screen shows all 6 zones with how built up each is. The total discount from every zone
  built is shown on the mothership screen.

## Target hardware
The state table gains one state. No per-frame cost.

## Acceptance criteria
- [ ] Every zone can be chosen and starts a game there.
- [ ] The cursor stops at the first and last zone.
- [ ] The state change obeys `ALLOWED` in `state.js`.

## Tests
Cursor, start and the allowed state changes.

## Documentation
The new state, in `docs/game-flow.md`.

