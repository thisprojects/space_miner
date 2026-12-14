# Timing and pixel budget

Status: in progress
Depends on: lines, erasing
Estimated size: 150 lines

## Intent
Replace the estimated 600 pixel limit with a measured one.

## Scope
- In: a demo drawing and erasing a worst-case scene, measurement, updating the budget.
- Out: optimising the rest of the game.

## Target hardware
Every screen write is contended. Measure in Fuse, for example with border colour changes.

## Acceptance criteria
- [x] Time for 600 line pixels plus erasing is measured on 128K timing.
- [x] Room left for game logic and sound is stated.
- [ ] `CLAUDE.md` and the display intents carry the measured limit.

## Tests
The demo scene is repeatable from a seed.

## Documentation
Method and results, in `docs/spectrum.md`.
