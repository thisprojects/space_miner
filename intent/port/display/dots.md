# Dots, the target, rockets, rings and ore

Status: draft
Depends on: shapes
Estimated size: 350 lines

## Intent
Everything drawn from dots, erased without boxes.

## Scope
- In: `screen_plot_dot` with a remembered list for each screen; target, rocket, explosion ring and ore drawing;
  `screen_tint_cell` for the red cross and yellow ring, made white again. The target is drawn
  only while the laser is on.
- Out: What moves them.

## Target hardware
Each screen keeps up to 128 dot addresses and 48 coloured cells. Clearing a dot is far cheaper
than a box.

## Acceptance criteria
- [ ] The screen matches JavaScript for each thing drawn.
- [ ] No dot or colour is left on either screen after swaps.
- [ ] The cost per dot is measured.

## Tests
Wrapping, a full list, erase across both screens.

## Documentation
`docs/spectrum.md`.
