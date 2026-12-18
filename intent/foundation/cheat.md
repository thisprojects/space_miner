# Cheat mode for testing

Status: done
Depends on: random (seed in the address), buildings, shop
Estimated size: 120 lines

## Intent
Testing zones, buildings and ships should not need hours of play. Opening the page with
`?cheat=1` starts every new game with the doors open.

## Scope
- In: the address option, and what it gives a new game: all six zones open, all ships on sale,
  999,999 credits and 9,999 of each ore in stock.
- Out: the Spectrum (there is no address; a cheat there would be a patched tape). Nothing else
  changes: levels are not completed, buildings are not built, ships are not owned, so every
  screen still has to be used to get what it gives.

## Behaviour
- It only touches records on the update a new game starts (the title is left), through the
  platform layer, as a debugger would. Game code does not know of it, so the recorded games, the
  Z80 and the rules are the same with or without it.
- The page shows CHEAT next to the seed while it is on.
- Without `?cheat=1` (or with any other value) nothing is different.

## Acceptance criteria
- [x] `?cheat=1` is the only thing that turns it on.
- [x] A new game under it has the zones open, the ships on sale, the credits and the stock.
- [x] Nothing else about the game is changed.

## Tests
The address parsing; the records after a new game; that the game's own rules are untouched.

## Documentation
How to use it, in `README.md`.
