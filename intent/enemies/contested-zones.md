# Contested zones

Status: draft, reviewed (not built)
Depends on: turrets, zones/choose-zone
Estimated size: about 250 lines, browser and Spectrum together

## Intent
Three zones (ZETA, EPSILON and DELTA) have turrets, which the Fighter is built for.

## Scope
- In: a flag in the zone table, turret positions for each contested zone, smaller asteroid
  waves while turrets are present, and which ship suits them.
- Out: the ship types themselves (`intent/ship/types.md`).

## Behaviour
- A contested zone places 1 or 2 turrets at the start of each level, at fixed spots on the turret grid (`x = 6 + 8n`, `y` 6 to
  153; `turrets.md`, part 3). A destroyed
  turret stays gone until the next level, when it is placed again.
- Waves are smaller (2 asteroids instead of 3) to keep inside the update budget.
- Destroying all turrets does not complete the level; ore still does.
- The three open in turn, after GAMMA, so the Fighter is on sale before the first turret
  (`progression/overview.md`). The turrets are tuned so the Fighter's long range lets it outshoot
  them, and the Scout struggles.

- The turrets column of `ZONE_TABLE` is already there as numbers (ZETA 1, EPSILON 2, DELTA 2; `progression/zone-parameters.md`),
  marked "not built". The waves in those zones are already 2 at the lowest difficulty.
- DELTA is the last zone: its turrets are there while the player builds the last building, and completing it still gives
  the victory page (`progression/victory.md`). The turrets do not stop that.
- A password restores the zones and ships, not the turrets: they are placed on entering a level, as asteroids are.

## Target hardware
A few bytes a zone in the zone table. The cost is the turrets' and rockets' time, so a
`contested` recorded game is added to `tests/spectrum/recordings.js` and timed.

## Acceptance criteria
- [ ] Contested zones start with their turrets and smaller waves.
- [ ] The busiest contested sky stays within the update budget, or its cost is reported.

## Tests
The recorded game, replayed in both versions and timed. **First, a harness step:** the `budget` and `replay` test programs have no
room for the code in bank 0 and use stand-ins (`tests/spectrum/bank-stubs.asm`), which a game with turrets cannot: they need the
bank built and loaded at `0xC000`, with the real stubs.

## Documentation
`docs/game-flow.md` and `CLAUDE.md` (the budget).

## Open questions
- Turret count and positions for each zone: tune by play.
