# Zone parameters: port

Status: draft
Depends on: progression/zone-parameters, port/game-flow/levels-waves, port/game-flow/buildings
Estimated size: 450 lines

## Intent
Each zone plays differently on the Spectrum, from the same six rows as the browser, and each zone keeps
its level.

## Scope
- In: the `Zone` record (19 bytes: the row of the zone played, 6 levels, 6 steps) and its routines
  `zone_reset`, `zone_load`, `zone_enter`, `zone_save`; `ZONE_TABLE` (42 bytes) in the slow block; the
  zone's figures read in waves, level, ore and credits; the pay multiple at delivery and in the tally.
- Out: turrets, the pacing numbers.

## How it works
- The table and `ZONE_*` equates are already in the generated files for JavaScript; this part makes the
  Z80 versions. `zone_load`: row = zone x 7 by `(z << 3) - z`, `LDIR` of 7 bytes. `zone_enter` also loads
  `STATS_LEVEL` and `STATS_DIFFICULTY` from the zone's slots.
- Waves: size = zone wave + difficulty >> 1 (at most 3), speed steps = difficulty >> 2 (at most 3) plus the
  zone's; the delay is the zone's. Ore: drift shift and life are parameters of `ore_spawn`.
- The ceiling replaces the constant 15 in `level_next`. Pay: `mothership_deliver` and `tally` add
  `CREDITS_PER_ORE` `pay` times (1 to 3), in a loop of at most 3.
- The Zone record is called in `begin`, `next level` and at game start. All the routines with a
  parameter keep a default for the routine tests that pass no zone: as the browser, none means ALPHA's
  old constants.

## Target hardware
- Fast memory about 60 bytes (the record and the five reads), slow 42 bytes of table and the code to
  enter a zone. Per update: none, the row is copied on entering a zone. Waves and levels already
  run rarely.
- The skies stay inside the limits: waves of at most 3, so GAMMA's cost is faster asteroids and a
  shorter wait, which the busiest-sky timing already covers for speed. Record one full GAMMA replay and
  one DELTA replay in Fuse for timing.

## Acceptance criteria
- [ ] Each zone's figures take effect in its levels only, and match JavaScript after every update of a
  replay in BETA, GAMMA and DELTA (the zone record compared).
- [ ] Each zone's level and steps are kept when the player leaves and returns, and a new game resets.
- [ ] Difficulty stops at each zone's ceiling and the levels go on.
- [ ] Pay is multiplied at delivery and in the tally, and the mission bonus is not.
- [ ] Every existing replay (ALPHA) still matches.
- [ ] A GAMMA and a DELTA game are timed and stay inside the budget's busy figure.

## Tests
Fuse: `zone.fuse.js` (the table, enter, save, ceiling, pay), replays in BETA, GAMMA and DELTA;
`zone` added to `game-records.js`. Update `tests/spectrum/recordings.js` with a cheat-start path.

## Documentation
`docs/spectrum.md`, `docs/memory.md`, `docs/game-flow.md` ("The Spectrum does not have the table yet"
removed), `progress.md`.
