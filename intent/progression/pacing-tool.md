# Pacing tool

Status: done
Depends on: progression (overview), zone-parameters, zones (buildings costs)
Estimated size: 200 lines, a development script with its tests

## Intent
The length of each zone is chosen on purpose, not found by accident.

## Scope
- In: `tools/pacing.js`, which reads the cost, pay and zone tables and prints for each zone the
  ore and credits needed to complete it, the pay of a typical level, how many levels that
  takes, and the same with each ship's price added; a table of targets (20 to 30 minutes a zone)
  and a warning where a zone is outside them.
- Out: simulating play: a level takes an assumed number of minutes, set in the script.

## Behaviour
- The pay of a level is the ore it asks for times the pay per ore of the zone.
- It prints one row for each zone and a total to win, and exits with an error if a zone is more
  than twice the target in either direction, so a change to a table that breaks the pacing is
  caught by `node --test`.

## Acceptance criteria
- [x] Prints the rows above for the real tables.
- [x] A changed table moves the figures.
- [x] The test fails for a zone outside the limits.

## Tests
The arithmetic on a small table; the limits; the real tables inside them.

## Documentation
How to read and tune it, in `docs/game-flow.md`.

## As built
`tools/pacing.js` (`pacing`, `problems`, `report`; run it with `node tools/pacing.js`), `tests/pacing.test.js` (5 tests), and a
"Pacing" section in `docs/game-flow.md`. The assumptions are in `ASSUMED`: 2.5 minutes a level, a target of 20 to 30
minutes, an error beyond twice that either way (under 10, over 60). A level is the average ore it asks for, delivered
exactly. The ship rows use the full price.

Fixed 2026-12-25: the tool still read 7 bytes for each zone's row after the rows grew to 11 (the turret figures), and
printed nonsense that the limits did not catch. It now takes the row's size and fields from `structs.js`, and the test
checks the real table's ceilings and pay.

What the real tables show (no table was changed): every zone is 9 levels and 22.5 minutes, because the building costs are
the same in every zone and each zone's difficulty starts at 0, so the ceiling never comes into it; zones differ only in the
pay multiplier. Credits are plentiful: a zone pays 3,480 to 9,000 against ships of 500, 1,200 and 2,500, so each ship is
affordable at once. Whether to differentiate the zones' length (costs rising by zone, or each zone starting at a higher
difficulty) and to make ships dear is the next tuning decision, with play.
