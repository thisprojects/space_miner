# Contested zones

Status: draft
Depends on: turrets, zones/choose-zone
Estimated size: 250 lines

## Intent
Three zones (ZETA, EPSILON and DELTA) have turrets, which the Fighter is built for.

## Scope
- In: a flag in the zone table, turret positions for each contested zone, smaller asteroid
  waves while turrets are present, and which ship suits them.
- Out: the ship types themselves (`intent/ship/types.md`).

## Behaviour
- A contested zone places 1 or 2 turrets at the start of each level, at fixed spots. A destroyed
  turret stays gone until the next level, when it is placed again.
- Waves are smaller (2 asteroids instead of 3) to keep inside the update budget.
- Destroying all turrets does not complete the level; ore still does.
- The three open in turn, after GAMMA, so the Fighter is on sale before the first turret
  (`progression/overview.md`). The turrets are tuned so the Fighter's long range lets it outshoot
  them, and the Scout struggles.

## Target hardware
A few bytes a zone in the zone table. The cost is the turrets' and rockets' time, so a
`contested` recorded game is added to `tests/spectrum/recordings.js` and timed.

## Acceptance criteria
- [ ] Contested zones start with their turrets and smaller waves.
- [ ] The busiest contested sky stays within the update budget, or its cost is reported.

## Tests
The recorded game, replayed in both versions and timed.

## Documentation
`docs/game-flow.md` and `CLAUDE.md` (the budget).

## Open questions
- Turret count and positions for each zone: tune by play.
