# Contested zones

Status: draft
Depends on: turrets, zones/choose-zone
Estimated size: 250 lines

## Intent
Some zones are harder: they have turrets, so the starting ship struggles.

## Scope
- In: a flag in the zone table, turret positions for each contested zone, smaller asteroid
  waves while turrets are present, and the rule for what ship a zone needs.
- Out: the ship types themselves (`intent/ship/modules.md`).

## Behaviour
- A contested zone places 1 or 2 turrets at the start of each level, at fixed spots. A destroyed
  turret stays gone until the next level, when it is placed again.
- Waves are smaller (2 asteroids instead of 3) to keep inside the update budget.
- Destroying all turrets does not complete the level; ore still does.
- Nothing locks a zone. Any can be chosen, and the turrets and waves are tuned so a better
  ship from the shipyard helps.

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
