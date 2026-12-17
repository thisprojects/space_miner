# Opening zones

Status: done in the browser; the Spectrum has the records and rules, not the screens
Depends on: progression (overview), zones (choose-zone, buildings)
Estimated size: 250 lines, in the browser; the Spectrum port is its own intent

## Intent
Completing a zone opens the next, and the player is told so.

## Scope
- In: the zones-open byte; Space on a closed zone doing nothing; dim drawing of closed zones on the
  map; a short screen and a fanfare when a zone becomes complete; the ships put on sale by it.
- Out: the password shown (`zones/passwords.md`), the victory screen (`victory.md`).

## Behaviour
- The zones open in the order ALPHA, BETA, GAMMA, ZETA, EPSILON, DELTA. A new game has ALPHA open.
- A zone is complete when its three buildings are at level 3. On the update that makes it so:
  the next zone opens, the ship it puts on sale is recorded (`BUILD_SALE`), a fanfare plays, and
  the building screen shows ZONE COMPLETE with the zone that opens named. Space goes back to the
  building table. The notice is a flag on the building screen, not a new state, because the state
  masks are one byte and all 8 bits are used.
- The ship line (THE HAULER IS NOW ON SALE) is added by the shop (`game-flow/mothership-shop.md`),
  because until then there is nothing to buy.
- Space on a zone that is not open does nothing and makes no sound.
- Completing a zone again later does nothing new.
- Completing DELTA shows the victory screen.

## Target hardware
Three bytes (zones open, ships on sale, the notice) beside the buildings, two 6-byte tables (`ZONE_NEXT`, `ZONE_SHIP`), a table of what each zone opens, a short
text screen in the slow block, and one new effect (the fanfare: a rising run of the existing
tones).

## Acceptance criteria
- [x] Only ALPHA is open at the start; each completion opens exactly the next.
- [x] A closed zone cannot be chosen, and is drawn dim.
- [x] The ship in the table becomes buyable on completion, and not before.
- [x] The screen and the fanfare happen once per completion.

## Tests
Each completion; a closed zone; the buy gate; a replay.

## Documentation
The rules, in `docs/game-flow.md`.
