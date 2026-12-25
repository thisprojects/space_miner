# Game over

Status: done (checkpoints since added: `zones/passwords.md`, `zones/continue.md`)
Depends on: ship (hull damage)
Estimated size: 150 lines

## Intent
The player has one ship. Losing it ends the game.

## Scope
- In: the game over screen and starting a new game.
- Out: high score table.

## Target hardware
A text screen using the 8x8 font.

## Acceptance criteria
- [x] Zero hull ends the game.
- [x] A new game starts with everything reset.

## Tests
Destruction in play and during the countdown; reset state.

## Documentation
Game states, in `docs/game-flow.md`.

## Notes
The return countdown does not exist yet. Destruction during it is checked in
`mothership-return.md`; the state table already allows it.

## Later change (progression)
Built: with a password held, the game over screen offers CONTINUE (`zones/continue.md`), and the title offers NEW GAME
and PASSWORD. A game over still loses the run since that password.
