# Pacing tool

Status: draft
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
- [ ] Prints the rows above for the real tables.
- [ ] A changed table moves the figures.
- [ ] The test fails for a zone outside the limits.

## Tests
The arithmetic on a small table; the limits; the real tables inside them.

## Documentation
How to read and tune it, in `docs/game-flow.md`.
