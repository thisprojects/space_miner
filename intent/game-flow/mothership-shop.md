# Mothership shop: ships

Status: done in the browser (the Spectrum shows the SHIPS line; the shop is `port/ship/types.md`)
Depends on: mothership-menu, ship (`fleet.md`, done), zones (buildings, choose-zone, zone opening), progression
Estimated size: 300 lines

## Intent
The player spends credits on new ships, and chooses which to fly.

## Scope
- In: a screen listing the ships, from a new line of the mothership menu; buying one; switching
  between those owned.
- Out: what each ship does (`ship/types.md`); building the shipyard (`zones/buildings.md`).
  There is no ammunition to buy: rockets belong to the ships.

## Behaviour
- A ship goes on sale when a zone is completed (`progression/overview.md`): the Hauler when
  ALPHA is, the Tank when BETA is, the Fighter when GAMMA is. It can then be bought at any
  mothership, wherever the player is.
- Each line shows a ship's name, outline and price, or ON SALE LATER, or OWNED, or FLYING.
- A ship is bought once and kept until game over (or the last password). Buying it also flies it.
- Switching between owned ships is free, at any mothership.
- The fuel and hull bars carry over unchanged to the new ship: switching repairs nothing.
- A new game owns only the Scout.
- The shipyard's levels cheapen ship prices as well as repairs (first guess 10%, 20%, 30%).

| Ship | Price (first guess) |
|---|---|
| Scout | owned |
| Hauler | 500 |
| Tank | 1,200 |
| Fighter | 2,500 |

A level's ore is worth roughly 150 to 800 credits, so the Hauler comes after a few levels of
careful spending, and the Fighter is the big purchase of the middle of the game.

## How it is reached
A SHIPS line under TRAVEL on the mothership menu opens the screen. It is a second page of the
building screen (the same state, with a page byte), not a state of its own: the state masks are one
byte and all 8 bits are used, so a ninth state would mean 16-bit masks in both versions. The page
covers the status panel as the building screen does. The fleet (`ship/fleet.md`) holds what is owned
and flown; `BUILD_SALE` (`progression/zone-opening.md`) says what can be bought.

## Target hardware
A text screen, with its code and words in slow memory. One byte of owned ships, one bit each.
Prices are 6 decimal digits, as credits.

## Acceptance criteria
- [x] Nothing can be bought without enough credits, and the price is taken once.
- [x] No ship can be bought before the zone that puts it on sale is complete.
- [x] Only owned ships can be flown.
- [x] Switching changes no fuel, hull, cargo or credits.
- [x] A new game starts with the Scout alone.

## Tests
Each zone completed, and none; exact, too few and spare credits; switching; game over.

## Documentation
The screen and prices, in `docs/game-flow.md`.

## Open questions
Prices, by play and the pacing tool. (Decided: passwords keep the ships owned.)
