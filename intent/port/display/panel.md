# The status panel

Status: draft
Depends on: text, foundation (maths)
Estimated size: 300 lines

## Intent
The status panel, redrawn only when a value changes. Its ore row counts down what is still to be
collected.

## Scope
- In: `panel.asm`: colours, labels, bars, icons and changed fields, for both screens;
  `level_still_needed`, the first routine of `level.asm`.
- Out: What changes the values.

## Target hardware
Each screen remembers what it shows. Comparing 9 fields must be cheap when nothing changes.

## Acceptance criteria
- [ ] The panel matches JavaScript, colours included.
- [ ] An ore count is required less aboard less delivered, and never below 00.
- [ ] The cost of an unchanged panel is measured.

## Tests
First draw, one change reaching both screens, bar ends, an ore count reaching zero.

## Documentation
`docs/spectrum.md`.
