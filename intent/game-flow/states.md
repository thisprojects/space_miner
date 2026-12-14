# Game states

Status: done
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
- [x] Only the defined changes of state can happen.

## Tests
Every change of state.

## Documentation
State diagram, in `docs/game-flow.md`.

## Decisions
The title screen shows the name and "press space".
