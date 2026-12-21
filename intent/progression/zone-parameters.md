# Zone parameters

Status: done in the browser and on the Spectrum (`port/game-flow/zone-parameters.md`)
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
As built, in `tools/tables.js` (`ZONE_TABLE`: one row of 7 bytes for each zone, by zone number,
ALPHA 0, BETA 1, GAMMA 2, DELTA 3, EPSILON 4, ZETA 5; the spine order is ALPHA BETA GAMMA ZETA
EPSILON DELTA):

| Zone | Ceiling | Speed: quarters added | Wave at the lowest difficulty | Wave delay (updates) | Ore drift shift | Ore life | Ore pay | Turrets | Tough after |
|---|---|---|---|---|---|---|---|---|---|
| ALPHA | 6 | 0 (slow) | 2 | 25 | 2 | 250 | x1 | 0 | never |
| BETA | 8 | 1 (normal) | 2 | 25 | 1 (flung twice as fast) | 200 | x1 | 0 | never |
| GAMMA | 12 | 2 (fast) | 3 | 10 (back sooner) | 2 | 250 | x2 | 0 | 60 s, then 3 min between (`TOUGH_AFTER`, `TOUGH_GAP`) |
| ZETA | 10 | 1 | 2 | 25 | 2 | 250 | x2 | 1 (not built) | never |
| EPSILON | 14 | 2 | 2 | 25 | 2 | 250 | x3 | 2 (not built) | never |
| DELTA | 16 | 2 | 2 | 25 | 1 | 200 | x3 | 2 (not built) | never |

ALPHA's row is what the game always did, except its ceiling (it was 15 for all): a level's difficulty
step is its number up to the ceiling, so levels go on past it. The speed adds to the quarters the
difficulty gives (up to 3), so the most is 5.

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
- The level counter is kept for each zone (`ZONE_LEVEL`, as 2 decimal digits) with the difficulty steps
  reached there (`ZONE_STEP`): 12 bytes of the `Zone` record, which also holds the row of the zone played.
  Entering a zone (`Zone.enter`) loads its row and its level; completing a level keeps them. A new game
  forgets them all. Travelling to a zone starts a fresh level there, as it always did.
- The pay multiplies what a piece pays, at delivery and in the ore count on the way to the mothership
  (`deliverCargo`, `updateTally`). The mission bonus is not multiplied.
- Waves are smaller while two turrets are alive, and the turret figures for every zone are in `contested-zones.md`.

## Target hardware
6 rows of about 8 bytes in the slow block, and a few bytes copied into the level's figures when
a zone is entered. The play loop reads the same constants as now, so it costs nothing extra.

## Acceptance criteria
- [x] Each zone's figures take effect in its levels, and only there.
- [x] Each zone's level counter is kept when the player leaves and returns.
- [x] Difficulty stops at the zone's ceiling and levels go on.
- [ ] Every zone and level can be completed (as `level-requirements.md`): not checked by play yet.
- [ ] No zone's sky goes over the update budget more than the busiest sky does now: needs the Z80
  to have the table; the waves stay at most 3 asteroids, so the sky is the same size.

## Tests
The table against the figures used; counters per zone; the ceiling; a recorded game in GAMMA
and in DELTA, timed in Fuse.

## Documentation
The table and how to tune it, in `docs/game-flow.md`.

## As built
`js/game/zone.js` (the `Zone` record and `ZONE_*`), read by `waves.js`, `level.js`, `ore.js`, `mothership.js`,
`tally.js` and `game.js` through an optional `zone` argument: with none, the old constants apply, so the
Z80's own tests and recorded games, which have no zone, are unchanged (`tests/zone-parameters.test.js`).
On the Spectrum the table is in the slow block and the `zone` record is read directly
(`port/game-flow/zone-parameters.md`). Four turret columns were added by `enemies/contested-zones.md`, part 2, in both
versions, with a fix: travelling to a zone now enters it, which it had not.
