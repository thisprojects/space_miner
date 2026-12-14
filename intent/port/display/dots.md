# Dots, the target, rockets, rings and ore

Status: draft
Depends on: shapes
Estimated size: 350 lines

## Intent
Everything drawn from dots, erased without boxes.

## Scope
- In: `screen_plot_dot` with a remembered list for each screen; target, rocket, explosion ring and ore drawing;
  red and yellow colour cells for the target, made white again.
- Out: What moves them.

## Target hardware
Each screen keeps up to 112 addresses. Clearing one is far cheaper than a box.

## Acceptance criteria
- [ ] The screen matches JavaScript for each thing drawn.
- [ ] No dot or colour is left on either screen after swaps.
- [ ] The cost per dot is measured.

## Tests
Wrapping, a full list, erase across both screens.

## Documentation
`docs/spectrum.md`.
