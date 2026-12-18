# Showing the rocket and the munitions notches

Status: done in the browser; the Spectrum's screens are part of `port/ship/types.md`
Depends on: weapons/rocket-types (done in the browser), game-flow/mothership-shop, zones/buildings
Estimated size: 250 lines in the browser; the Spectrum is part of `port/ship/types.md`

## Intent
The munitions factory raises every ship's rocket, but nothing on any screen says so. The player
cannot see what a ship's rocket is, what the factory has added, or what the next level will add.
They should be able to, before they spend ore on it and before they choose a ship.

## Scope
- In: the rocket's three figures (speed, range, blast size), with the notches' part shown, on the
  ships screen; and what the factory's next level would add, on the building screen; the same
  figures from one routine in both versions of the screens; tests; docs.
- Out: changing any figure (`rocket-types.md` owns them); the status panel in play (it is full).

## Behaviour
- **The ships screen** (`game-flow/mothership-shop.md`): under the ship list (row 17), a line for the ship
  the arrow is on, as it would fire now: `SPD 6 RNG 127 BLAST 15`; on BACK, the ship flown. A figure the factory
  has raised is shown as its whole value with the added part after it in brackets, for example
  `SPD 4+2`. The blast is shown as its radius in pixels, the others as numbers. An unowned ship
  shows its figures too (they are what it would fire), so the player can compare before buying.
- **The building screen** (`zones/buildings.md`): on the munitions factory's row, beside its
  level, the notch the next level gives: `NEXT +1 SPD`, `NEXT +10 RNG`, `NEXT +1 BLAST`, or
  `NEXT NONE` when the level gives no notch (only every third level does), or nothing at the
  top. Costs are unchanged.
- **Where the figures come from:** the same tables the game uses (`SHIP_TYPE_TABLE`, `MUNITIONS_STEPS`),
  read through one function, so what is shown is what is fired. No figure is computed twice.
- The figures are text drawn with the screen's own font. Colour: the bracketed part in the
  munitions factory's colour on the building screen (as its icon), white elsewhere.

## Target hardware
Words and digits only, drawn once when a screen opens or when the arrow moves: no line drawing,
no per-update cost in play. About 120 bytes of code and 60 of words in the slow block.

## Acceptance criteria
- [x] The ships screen shows each ship's rocket as it would fire now, including the notches.
- [x] The part the factory added is shown separately from the ship's own figure.
- [x] The building screen shows what the munitions factory's next level adds, or nothing at the top.
- [x] After building a notch level, both screens change at once.
- [x] The figures shown equal those of the rocket actually launched, at every level and ship.

## Tests
Each ship at 0, 3, 6, 9, 12, 15 and 18 levels against `Fleet.rocketSpeed`/`rocketRange`/`blastSize`; the
text on both screens; the figures against a rocket fired in a game.

## Documentation
The two screens, in `docs/game-flow.md`.

## Open questions
- Whether the mothership menu should also show the flown ship's rocket (it has the room).
- Whether the ships screen should show the other figures too (turning, thrust, fuel burn) so
  ships can be compared fully: probably a separate intent.

## As built
`js/game/readout.js` (`rocketBase`, `rocketTotal`, `rocketAdded`, `nextNotch`), drawn by `js/platform/shop.js` and
`build.js`. The notches are read from the buildings, not the fleet, which takes them only at launch. The
building screen's line is on the row under the factory's name: `NEXT +1 SPEED`, `+10 RANGE`, `+1 BLAST` or
`NEXT NONE`; a factory finished in that zone says nothing. The numbers are written as plain text in the
browser; the Z80 will turn binary to decimal (a small routine, no division: subtract 100 and 10).
The colour of the added part is not done: it reads as `4+2` in white. `tests/rocket-readout.test.js`.
