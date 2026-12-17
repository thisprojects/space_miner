# Victory

Status: draft
Depends on: zone-opening
Estimated size: 150 lines

## Intent
Completing the last zone ends the climb with a finish, not a quiet menu.

## Scope
- In: a victory screen when DELTA is completed, with a picture and the player's totals; a
  longer fanfare; then the mothership as before, so the player can keep farming.
- Out: a score table, an ending story.

## Behaviour
- The screen shows YOU WIN, a picture drawn with lines, the ships owned and the number of levels
  played. Space goes on to the mothership menu. The game does not end: the player keeps playing.
- The victory password (`zones/passwords.md`) shows once, marking the game won.

## Target hardware
One text screen and picture in the slow block (about 300 bytes), and one tune of the existing
effects or a short passage for the music player.

## Acceptance criteria
- [ ] It appears once, on completing the last zone.
- [ ] After it the game goes on as before.

## Tests
Reaching it; once only; the screen.

## Documentation
`docs/game-flow.md`.
