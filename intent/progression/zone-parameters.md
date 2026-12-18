# Zone parameters

Status: draft
Depends on: progression (overview), game-flow (level-requirements, waves), ore (ore-pieces)
Estimated size: 300 lines

## Intent
Each zone plays differently, from one table, so the problem each zone sets (`overview.md`) is
real and not a name.

## Scope
- In: a table with a row for each zone, read where a level starts and where ore, waves and pay
  are set; the level counter for each zone; the difficulty ceiling.
- Out: turrets (`enemies/contested-zones.md`), the ships, the pay and building costs
  (`pacing-tool.md` sets those numbers).

## The table (first guesses, to tune with the pacing tool and by play)
| Zone | Ceiling | Asteroid speed | Wave | Ore drift | Ore life | Ore pay | Turrets | Tough after |
|---|---|---|---|---|---|---|---|---|
| ALPHA | 6 | slow | 2 | normal | 250 | x1 | 0 | never |
| BETA | 8 | normal | 2 | fast: ore is flung far | 200 | x1 | 0 | never |
| GAMMA | 12 | fast | 3, back sooner | normal | 250 | x2 | 0 | 60 s, then 3 min between (built: `TOUGH_AFTER`, `TOUGH_GAP`) |
| ZETA | 10 | normal | 2 | normal | 250 | x2 | 1 | never |
| EPSILON | 14 | fast | 2 | normal | 250 | x3 | 2 | never |
| DELTA | 16 | fast | 2 | fast | 200 | x3 | 2 | never |

- "Dense" in GAMMA does **not** mean more than 3 asteroids: a wave stays at most 3 and the sky
  at most 3 whole asteroids, the limit the budget gives (`CLAUDE.md`). GAMMA is dense because the
  asteroids are fast and the next wave comes as soon as the screen clears, so there is no
  quiet moment. Anything that needed more on screen at once is a wrong feature until the budget
  grows.
- GAMMA gives the Tank's plough its reason to exist: a time (first guess 60 seconds into a level, then 3 minutes between waves)
  after which its asteroids turn tough and only the plough breaks them (`asteroids/tough.md`). The
  table gains a column, "Tough after", in seconds, 0 for none: GAMMA 60, the others 0 until a later
  zone calls for it.
- BETA's ore is flung fast and fades sooner, so the Hauler's wide pickup matters.
- The level counter is kept for each zone: 6 bytes. Difficulty is the level up to the ceiling.
- Turret zones have smaller waves, as `contested-zones.md` says.

## Target hardware
6 rows of about 8 bytes in the slow block, and a few bytes copied into the level's figures when
a zone is entered. The play loop reads the same constants as now, so it costs nothing extra.

## Acceptance criteria
- [ ] Each zone's figures take effect in its levels, and only there.
- [ ] Each zone's level counter is kept when the player leaves and returns.
- [ ] Difficulty stops at the zone's ceiling and levels go on.
- [ ] Every zone and level can be completed (as `level-requirements.md`).
- [ ] No zone's sky goes over the update budget more than the busiest sky does now.

## Tests
The table against the figures used; counters per zone; the ceiling; a recorded game in GAMMA
and in DELTA, timed in Fuse.

## Documentation
The table and how to tune it, in `docs/game-flow.md`.
