# Return to mothership

Status: draft
Depends on: level-requirements, ore (collection), display (status panel)
Estimated size: 300 lines

## Intent
The player delivers carried ore at any time and is paid for it.

## Scope
- In: the key, countdown, payment, level progress, mission bonus, going back out or to the next level.
- Out: refuel, repair and buying (`mothership-menu.md`).

## Countdown
Pressing the key starts a countdown. Controls are locked, the ship drifts and can still be
damaged. It cannot be cancelled. If the ship is destroyed first, carried ore is lost.

## Target hardware
The countdown is one byte, reduced each update; its length is a tunable constant.
`CREDITS_PER_ORE` and `MISSION_BONUS` are constants that can be changed. Credits are added
once per piece, with no multiply. They are stored as 6 decimal digits in 3 bytes (proposal)
so they can be shown without dividing.

## Acceptance criteria
- [ ] Every delivered piece pays `CREDITS_PER_ORE`, including pieces above the requirement.
- [ ] The bonus is paid only if the whole level is delivered on the first trip.
- [ ] Controls do nothing during the countdown, and damage still applies.
- [ ] A partial delivery pays no bonus and the level continues with progress kept.
- [ ] Delivering the last required ore completes the level.
- [ ] Carried counts are empty afterwards.
- [ ] Destruction during the countdown ends the game.

## Tests
Empty, partial, exact and surplus deliveries; credit limit.

## Documentation
Payment rules and constants, in `docs/game-flow.md`.

## Open questions
- Does losing the ship end the first go? Proposal: yes.
