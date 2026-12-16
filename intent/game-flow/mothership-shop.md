# Mothership shop: ships

Status: draft
Depends on: mothership-menu, ship (types), zones (buildings, choose-zone)
Estimated size: 300 lines

## Intent
The player spends credits on new ships, and chooses which to fly.

## Scope
- In: a screen listing the ships, from a new line of the mothership menu; buying one; switching
  between those owned.
- Out: what each ship does (`ship/types.md`); rocket ammunition, which `weapons/rocket-types.md`
  adds to this screen; building the shipyard (`zones/buildings.md`).

## Behaviour
- A ship can be bought only where the current zone's shipyard sells it: the Hauler at level 1,
  the Fighter at level 2, the Tank at level 3.
- Each line shows a ship's name, outline and price, or OWNED, or FLYING.
- A ship is bought once and kept until game over. Buying it also flies it.
- Switching between owned ships is free, at any zone's mothership.
- The fuel and hull bars carry over unchanged to the new ship: switching repairs nothing.
- A new game owns only the Scout.

| Ship | Price (first guess) |
|---|---|
| Scout | owned |
| Hauler | 500 |
| Fighter | 800 |
| Tank | 800 |

A level's ore is worth roughly 150 to 800 credits, so the first new ship comes after a few levels
of careful spending.

## Target hardware
A text screen, with its code and words in slow memory. One byte of owned ships, one bit each.
Prices are 6 decimal digits, as credits.

## Acceptance criteria
- [ ] Nothing can be bought without enough credits, and the price is taken once.
- [ ] No ship can be bought where the zone's shipyard is below the level that sells it.
- [ ] Only owned ships can be flown.
- [ ] Switching changes no fuel, hull, cargo or credits.
- [ ] A new game starts with the Scout alone.

## Tests
Each shipyard level, and none; exact, too few and spare credits; switching; game over.

## Documentation
The screen and prices, in `docs/game-flow.md`.

## Open questions
Prices, by play. Whether passwords keep the ships owned (`zones/passwords.md`).
