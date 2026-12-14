# Game states

Status: draft
Depends on: foundation (game loop), display (text)
Estimated size: 200 lines

## Intent
Move cleanly between the screens of the game.

## Scope
- In: title, playing, return countdown, mothership menu, game over.
- Out: the contents of each screen.

## Target hardware
One state byte selecting a routine from a table.

## Acceptance criteria
- [ ] Only the defined changes of state can happen.

## Tests
Every change of state.

## Documentation
State diagram, in `docs/game-flow.md`.

## Open questions
What the title screen shows. Proposal: name and "press space".
