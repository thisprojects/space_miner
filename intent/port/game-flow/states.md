# Title, play and game over

Status: draft
Depends on: levels-waves, ship (harm), display (text)
Estimated size: 350 lines

## Intent
A whole game can be started, lost and started again.

## Scope
- In: `state.asm`, `game.asm`, the title and game over screens, seeding from the machine.
- Out: The mothership.

## Target hardware
A state byte and a table of routines. The seed comes from the frame count when Space is pressed.

## Acceptance criteria
- [ ] Only the changes JavaScript allows can happen.
- [ ] A new game resets everything.

## Tests
Every change of state, reset.

## Documentation
`docs/spectrum.md`.
