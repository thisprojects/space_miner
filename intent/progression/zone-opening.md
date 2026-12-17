# Opening zones

Status: draft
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
  the next zone opens, the ship it puts on sale becomes buyable, a fanfare plays, and a screen
  says ZONE COMPLETE with the new ship or zone named. Space goes on to the mothership menu.
- Completing a zone again later does nothing new.
- Completing DELTA shows the victory screen.

## Target hardware
One byte (bits for zones open) beside the buildings, a table of what each zone opens, a short
text screen in the slow block, and one new effect (the fanfare: a rising run of the existing
tones).

## Acceptance criteria
- [ ] Only ALPHA is open at the start; each completion opens exactly the next.
- [ ] A closed zone cannot be chosen, and is drawn dim.
- [ ] The ship in the table becomes buyable on completion, and not before.
- [ ] The screen and the fanfare happen once per completion.

## Tests
Each completion; a closed zone; the buy gate; a replay.

## Documentation
The rules, in `docs/game-flow.md`.
